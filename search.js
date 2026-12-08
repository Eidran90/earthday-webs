(() => {
    const form = document.querySelector(".site-search");
    const input = form && form.querySelector('input[type="search"]');
    const results = document.querySelector("#search-results");
    const pageFiles = [
        "index.html",
        "event.html",
        "news.html",
        "content.html",
        "clips.html",
        "about.html",
        "social-media.html",
        "feedback.html"
    ];
    let pageIndexPromise;

    if (!form || !input || !results) {
        return;
    }

    const normalize = (text) => text.replace(/\s+/g, " ").trim().toLocaleLowerCase();

    const loadPages = () => {
        if (!pageIndexPromise) {
            pageIndexPromise = Promise.all(pageFiles.map(async (file) => {
                const response = await fetch(new URL(file, document.baseURI));
                if (!response.ok) {
                    throw new Error(`Could not load ${file} (${response.status}).`);
                }

                const html = await response.text();
                const page = new DOMParser().parseFromString(html, "text/html");
                page.querySelectorAll("header, nav, script, style").forEach((element) => element.remove());
                page.querySelectorAll("br").forEach((element) => element.replaceWith(" "));

                const text = [
                    page.title,
                    page.body.textContent,
                    ...Array.from(page.body.querySelectorAll("img"), (image) => image.alt)
                ].join(" ");

                return {
                    file,
                    title: page.title.replace(/^London Earth Day - /, ""),
                    text: normalize(text)
                };
            }));
        }

        return pageIndexPromise;
    };

    const showMessage = (message) => {
        results.replaceChildren();
        const paragraph = document.createElement("p");
        paragraph.textContent = message;
        results.append(paragraph);
        results.hidden = false;
    };

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const query = normalize(input.value);
        if (!query) {
            showMessage("Enter a word or phrase to search.");
            return;
        }

        showMessage("Searching…");

        try {
            const allTerms = query.split(" ").filter(Boolean);
            const stopWords = new Set(["a", "an", "and", "for", "in", "is", "of", "on", "our", "the", "to", "us"]);
            const meaningfulTerms = allTerms.filter((term) => !stopWords.has(term));
            const terms = meaningfulTerms.length ? meaningfulTerms : allTerms;
            const pages = await loadPages();
            const matches = pages.map((page) => {
                const score = terms.reduce((total, term) => {
                    const position = page.text.indexOf(term);
                    return total + (position === -1 ? 0 : 1);
                }, 0);

                return { ...page, score, exactMatch: page.text.includes(query) };
            }).filter((page) => page.score > 0)
                .filter((page) => page.score === terms.length)
                .sort((first, second) => Number(second.exactMatch) - Number(first.exactMatch));

            results.replaceChildren();
            if (matches.length === 0) {
                showMessage(`No pages found for "${input.value.trim()}".`);
                return;
            }

            const heading = document.createElement("p");
            heading.textContent = `Search results for "${input.value.trim()}":`;
            results.append(heading);

            const list = document.createElement("ul");
            matches.forEach((match) => {
                const item = document.createElement("li");
                const link = document.createElement("a");
                link.href = match.file;
                link.textContent = match.title;
                item.append(link);
                list.append(item);
            });
            results.append(list);
            results.hidden = false;
        } catch (error) {
            showMessage("Search could not load the website pages. Open the site through a local web server and try again.");
            console.error("Site search failed:", error);
        }
    });
})();
