const approvedMovies = new Set([
    "TheGeneral"
]);

let movies = [
    {
        id: 1,
        title: "Night of the Living Dead",
        year: 1968,
        category: "Horror",
        poster: "https://archive.org/services/img/night_of_the_living_dead",
        video: "https://archive.org/details/night_of_the_living_dead"
    },
    {
        id: 2,
        title: "The General",
        year: 1926,
        category: "Comedy",
        poster: "https://archive.org/services/img/TheGeneral",
        video: "https://archive.org/details/TheGeneral",
        approved: approvedMovies.has("TheGeneral")
    },
    {
        id: 3,
        title: "His Girl Friday",
        year: 1940,
        category: "Comedy",
        poster: "https://archive.org/services/img/his_girl_friday",
        video: "https://archive.org/details/his_girl_friday"
    }
];


const movieGrid = document.querySelector("#movie-grid");

function displayMovies(movieList) {
    movieGrid.replaceChildren();

    movieList.forEach(movie => {
        const card = document.createElement("article");
        card.className = "movie-card";

        const image = document.createElement("img");

        image.src = movie.poster || "images/movie-placeholder.svg";
        image.alt = `${movie.title} poster`;
        image.loading = "lazy";

        image.addEventListener("error", () => {
            image.src = "images/movie-placeholder.svg";
        }, { once: true });

        const info = document.createElement("div");
        info.className = "movie-info";

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const details = document.createElement("p");
        details.textContent = movie.duration
            ? `${movie.duration} | ${movie.category}`
            : `${movie.year} | ${movie.category}`;

        const action = document.createElement(
            movie.approved === true || movie.embed ? "button" : "a"
        );

        action.className = "watch-btn";

        if (movie.approved === true || movie.embed) {
            action.type = "button";
            action.textContent = "▶ Watch Now";
            action.addEventListener("click", () => playMovie(movie.id));
        } else {
            action.href = movie.video;
            action.target = "_blank";
            action.rel = "noopener noreferrer";
            action.textContent = "View Details";
        }

        info.append(title, details, action);

        if (movie.externalUrl) {
            const externalLink = document.createElement("a");
            externalLink.className = "movie-source-link";
            externalLink.href = movie.externalUrl;
            externalLink.target = "_blank";
            externalLink.rel = "noopener noreferrer";
            externalLink.textContent = "View on Eporner";
            info.append(externalLink);
        }

        card.append(image, info);
        movieGrid.append(card);
    });
}

displayMovies(movies);


const moviePlayer = document.querySelector("#movie-player");
const videoFrame = document.querySelector("#video-frame");
const playerTitle = document.querySelector("#player-title");
const closePlayer = document.querySelector("#close-player");

function playMovie(id) {
    const movie = movies.find(movie => movie.id === id);

    if (!movie || (movie.approved !== true && !movie.embed)) return;

    playerTitle.textContent = movie.title;

    videoFrame.src = movie.embed || movie.video.replace("/details/", "/embed/");

    moviePlayer.showModal();
}

closePlayer.addEventListener("click", () => {
    moviePlayer.close();
});

moviePlayer.addEventListener("close", () => {
    videoFrame.removeAttribute("src");
});



const categoryButtons = document.querySelectorAll(".category-btn");
const adultAgeDialog = document.querySelector("#adult-age-dialog");
const adultAgeConfirm = document.querySelector("#adult-age-confirm");
const adultAgeCancel = document.querySelector("#adult-age-cancel");

let selectedCategory = "All";
let adultAgeConfirmed = false;

function filterMovies() {

    const filteredMovies = movies.filter(movie => {
        const matchesCategory =
            selectedCategory === "All" ||
            movie.category === selectedCategory;

        return matchesCategory;
    });

    displayMovies(filteredMovies);

    if (filteredMovies.length === 0) {
        const message = document.createElement("p");
        message.className = "no-results";
        message.textContent = "No movies found.";
        movieGrid.replaceChildren(message);
    }
}


const loadMoreButton = document.querySelector("#load-more");

let currentPage = 1;
let adultPage = 1;
const moviesPerPage = 20;
let isLoading = false;
let isAdultLoading = false;
let adultMoviesCache = [];


function detectCategory(movie) {
    const metadata = [
        movie.title,
        movie.subject,
        movie.description
    ].join(" ").toLowerCase();

    const categories = [
        "Horror",
        "Comedy",
        "Western",
        "Action",
        "Drama",
        "Documentary",
        "Romance",
        "Adventure",
        "Adult",
        "Fantasy"
    ];

    return categories.find(category =>
        metadata.includes(category.toLowerCase())
    ) || "Uncategorized";
}

async function fetchMovies() {
    if (selectedCategory === "Adult") {
        return fetchAdultMovies();
    }

    if (isLoading) return;

    isLoading = true;
    loadMoreButton.disabled = true;
    loadMoreButton.textContent = "Loading movies...";

    const requestCategory = selectedCategory;
    const requestPage = currentPage;
    let query = "collection:feature_films";

    if (requestCategory !== "All") {
        query += ` AND subject:"${requestCategory}"`;
    }

    const apiUrl = new URL("https://archive.org/advancedsearch.php");
    apiUrl.searchParams.set("q", query);
    ["identifier", "title", "year", "subject", "description"].forEach(field => {
        apiUrl.searchParams.append("fl[]", field);
    });
    apiUrl.searchParams.set("sort[]", "identifier asc");
    apiUrl.searchParams.set("rows", String(moviesPerPage));
    apiUrl.searchParams.set("page", String(requestPage));
    apiUrl.searchParams.set("output", "json");

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error("Failed to fetch movies");
        }

        const data = await response.json();

        const apiMovies = data.response.docs
            .filter(movie => movie.identifier && movie.title)
            .map((movie, index) => ({
                id: requestPage * 100 + index,
                title: String(movie.title).replace(/[<>&"']/g, ""),
                year: Number(movie.year) || "Unknown",
                category: detectCategory(movie),
                poster: `https://archive.org/services/img/${encodeURIComponent(movie.identifier)}`,
                video: `https://archive.org/details/${encodeURIComponent(movie.identifier)}`,
                approved: approvedMovies.has(movie.identifier)
            }));

        if (selectedCategory !== requestCategory) return;

        movies = [...movies, ...apiMovies];

        filterMovies();

        currentPage = requestPage + 1;

        if (data.response.docs.length < moviesPerPage) {
            loadMoreButton.hidden = true;
        }

    } catch (error) {
        console.error("Error loading movies:", error);

    } finally {
        isLoading = false;
        if (selectedCategory !== "Adult") {
            loadMoreButton.disabled = false;
            loadMoreButton.textContent = "Load More Movies";
        }
    }
}

async function fetchAdultMovies() {
    if (isAdultLoading) return;

    isAdultLoading = true;
    loadMoreButton.disabled = true;
    loadMoreButton.textContent = "Loading videos...";

    const page = adultPage;
    if (page === 1 && adultMoviesCache.length === 0) {
        movieGrid.textContent = "Loading Adult videos...";
    }

    const apiUrl = new URL("https://www.eporner.com/api/v2/video/search/");
    apiUrl.searchParams.set("query", "all");
    apiUrl.searchParams.set("per_page", String(moviesPerPage));
    apiUrl.searchParams.set("page", String(page));
    apiUrl.searchParams.set("order", "latest");
    apiUrl.searchParams.set("thumbs", "default");
    apiUrl.searchParams.set("added_after", "2020-01-01");

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error(`Failed to fetch Adult videos: ${response.status}`);
        }

        const data = await response.json();

        if (!Array.isArray(data.videos) || !Number.isInteger(data.total_pages)) {
            throw new Error("Unexpected response from the Adult video provider");
        }

        const adultMovies = data.videos.flatMap(video => {
            if (
                !video.id ||
                !video.title ||
                typeof video.embed !== "string" ||
                typeof video.url !== "string"
            ) {
                return [];
            }

            let embedUrl;
            let externalUrl;

            try {
                embedUrl = new URL(video.embed);
                externalUrl = new URL(video.url);
            } catch {
                return [];
            }

            if (
                embedUrl.protocol !== "https:" ||
                embedUrl.hostname !== "www.eporner.com" ||
                !embedUrl.pathname.startsWith("/embed/") ||
                externalUrl.protocol !== "https:" ||
                externalUrl.hostname !== "www.eporner.com"
            ) {
                return [];
            }

            return [{
                id: `eporner-${video.id}`,
                title: String(video.title),
                duration: String(video.length_min || ""),
                category: "Adult",
                poster: video.default_thumb?.src || "images/movie-placeholder.svg",
                embed: embedUrl.href,
                externalUrl: externalUrl.href
            }];
        });

        if (selectedCategory !== "Adult") return;

        if (page === 1) {
            adultMoviesCache = adultMovies;
            movies = adultMovies;
        } else {
            movies = [...movies, ...adultMovies];
        }
        filterMovies();

        if (page >= data.total_pages) {
            loadMoreButton.hidden = true;
        } else {
            adultPage = page + 1;
        }
    } catch (error) {
        console.error("Error loading Adult videos:", error);

        if (selectedCategory === "Adult") {
            filterMovies();

            const message = document.createElement("p");
            message.className = "no-results";
            message.textContent = "Unable to load Adult videos. Please try again later.";
            movieGrid.append(message);
        }
    } finally {
        isAdultLoading = false;

        if (selectedCategory === "Adult") {
            loadMoreButton.disabled = false;
            loadMoreButton.textContent = "Load More Movies";
        }
    }
}

loadMoreButton.addEventListener("click", fetchMovies);

async function selectCategory(button) {
    const isAdultCategory = button.dataset.category === "Adult";
    if (!isAdultCategory && (isFreeLoading || isLoading)) return;

    selectedGenre = button.dataset.category.toLowerCase();

    categoryButtons.forEach(btn => {
        btn.classList.remove("active");
        btn.setAttribute("aria-pressed", "false");
    });

    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");

    selectedCategory = button.dataset.category;

    currentPage = 1;
    adultPage = 1;
    movies = selectedCategory === "Adult" ? adultMoviesCache : [];
    loadMoreButton.hidden = false;

    tubiPage = 1;
    freePage = 1;
    tubiMovieGrid.replaceChildren();
    freeMovieGrid.replaceChildren();

    if (selectedCategory === "Adult") {
        loadMoreTubi.hidden = true;
        loadMoreFree.hidden = true;
        latestMovieGrid.textContent = "Adult videos are listed below.";
        if (adultMoviesCache.length > 0) {
            filterMovies();
        } else {
            movieGrid.textContent = "Loading Adult videos...";
        }
        document.documentElement.style.scrollBehavior = "auto";
        document.querySelector("#movies").scrollIntoView({
            block: "start"
        });
        document.documentElement.style.removeProperty("scroll-behavior");
        await fetchMovies();
        return;
    }

    loadMoreTubi.hidden = false;
    loadMoreFree.hidden = false;
    fetchTubiMovies();

    await Promise.all([fetchMovies(), fetchFreeMovies(), fetchLatestMovies()]);
}

categoryButtons.forEach(button => {
    button.addEventListener("click", async () => {
        if (button.dataset.category === "Adult" && !adultAgeConfirmed) {
            adultAgeDialog.showModal();
            return;
        }

        if (
            button.dataset.category !== "Adult" &&
            (isFreeLoading || isLoading)
        ) {
            return;
        }

        await selectCategory(button);
    });
});

adultAgeConfirm.addEventListener("click", () => {
    adultAgeConfirmed = true;
    adultAgeDialog.close();

    const adultButton = document.querySelector(
        '.category-btn[data-category="Adult"]'
    );
    selectCategory(adultButton);
});

adultAgeCancel.addEventListener("click", () => {
    adultAgeDialog.close();
});

fetchMovies();


const latestMovieGrid = document.querySelector("#latest-movie-grid");

let latestRequest = 0;

async function fetchLatestMovies() {
    const request = ++latestRequest;
    latestMovieGrid.textContent = "Loading latest movies...";

    try {
        const response = await fetch(
                `/api/movies/latest?category=${encodeURIComponent(selectedGenre)}`
        );

        if (!response.ok) {
            throw new Error("Failed to load latest movies");
        }

        const latestMovies = await response.json();
        if (request !== latestRequest) return;

        latestMovieGrid.replaceChildren();

        if (latestMovies.length === 0) {
            latestMovieGrid.textContent =
                "No latest movies found in this category.";
            return;
        }

        latestMovies.forEach(movie => {
            const card = document.createElement("article");
            card.className = "movie-card";

            const image = document.createElement("img");

            image.src = movie.poster_path
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : "images/movie-placeholder.svg";
            image.addEventListener("error", () => {
                image.src = "images/movie-placeholder.svg";
            }, { once: true });

            image.alt = `${movie.title} poster`;
            image.loading = "lazy";

            const info = document.createElement("div");
            info.className = "movie-info";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const year = document.createElement("p");
            year.textContent = movie.release_date?.slice(0, 4) || "Unknown";

            const rating = document.createElement("span");
            rating.className = "movie-rating";
            rating.textContent = `★ ${Number(movie.vote_average || 0).toFixed(1)}`;

            const link = document.createElement("a");
            link.className = "watch-btn";
            link.href = `https://www.themoviedb.org/movie/${movie.id}`;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "View Details";

            const trailerButton = document.createElement("button");

            trailerButton.className = "watch-btn trailer-btn";
            trailerButton.textContent = "▶ Watch Trailer";

            trailerButton.addEventListener("click", () => {
                playTrailer(movie.id, movie.title);
            });

            const providersButton = document.createElement("button");

            providersButton.className = "watch-btn providers-btn";
            providersButton.textContent = "Where to Watch";

            providersButton.addEventListener("click", () => {
                showProviders(movie.id, movie.title);
            });

            info.append(
                title,
                year,
                rating,
                trailerButton,
                providersButton,
                link
            );
            card.append(image, info);
            latestMovieGrid.append(card);
        });

    } catch (error) {
        console.error(error);
        if (request === latestRequest) latestMovieGrid.textContent = "Unable to load latest movies.";
    }
}



async function playTrailer(movieId, title) {
    try {
        const response = await fetch(
            `/api/movies/${movieId}/trailer`
        );

        if (!response.ok) {
            alert("Official trailer is unavailable.");
            return;
        }

        const trailer = await response.json();

        playerTitle.textContent = `${title} - Official Trailer`;

        videoFrame.src =
            `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1`;

        moviePlayer.showModal();

    } catch (error) {
        console.error(error);
        alert("Unable to load trailer.");
    }
}

const providersDialog = document.querySelector("#providers-dialog");
const providersTitle = document.querySelector("#providers-title");
const providersContent = document.querySelector("#providers-content");
const closeProviders = document.querySelector("#close-providers");

closeProviders.addEventListener("click", () => {
    providersDialog.close();
});

async function showProviders(movieId, movieTitle) {
    providersTitle.textContent = `Where to Watch: ${movieTitle}`;
    providersContent.textContent = "Finding streaming services...";

    providersDialog.showModal();

    try {
        const response = await fetch(
            `/api/movies/${movieId}/providers`
        );

        if (!response.ok) {
            throw new Error("Unable to retrieve providers");
        }

        const data = await response.json();

        providersContent.replaceChildren();

        renderProviderGroup("Free Streaming", data.free, true);
        renderProviderGroup("Free with Ads", data.ads, true);
        renderProviderGroup("Subscription", data.subscription);
        renderProviderGroup("Rent", data.rent);
        renderProviderGroup("Buy", data.buy);

        if (!providersContent.children.length) {
            providersContent.textContent =
                "No streaming providers are currently listed for this movie.";
        }

        if (data.link) {
            const link = document.createElement("a");

            link.href = data.link;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "watch-btn providers-btn";
            link.textContent = "Visit Streaming Options";

            providersContent.append(link);
        }

    } catch (error) {
        console.error(error);
        providersContent.textContent =
            "Unable to load streaming options.";
    }
}

function renderProviderGroup(title, providers, isFree = false) {
    if (!providers || providers.length === 0) {
        return;
    }

    const group = document.createElement("section");

    group.className = isFree
        ? "provider-group free-provider"
        : "provider-group";

    const heading = document.createElement("h3");
    heading.textContent = title;

    group.append(heading);

    providers.forEach(provider => {
        const item = document.createElement("div");
        item.className = "provider-item";

        const logo = document.createElement("img");

        if (provider.logo_path) {
            logo.src =
                `https://image.tmdb.org/t/p/w92${provider.logo_path}`;
        }

        logo.alt = "";

        const name = document.createElement("span");
        name.textContent = provider.provider_name;

        item.append(logo, name);
        group.append(item);
    });

    providersContent.append(group);
}

const freeMovieGrid = document.querySelector("#free-movie-grid");
const loadMoreFree = document.querySelector("#load-more-free");

let freePage = 1;
let isFreeLoading = false;
let selectedGenre = "all";
async function fetchFreeMovies() {
    if (isFreeLoading) return;

    isFreeLoading = true;
    loadMoreFree.disabled = true;
    loadMoreFree.textContent = "Loading...";

    try {
        const response = await fetch(
            `/api/movies/free?page=${freePage}&category=${encodeURIComponent(selectedGenre)}`
         );

        if (!response.ok) {
            throw new Error("Failed to load free movies");
        }

        const freeMovies = await response.json();

        if (freePage === 1) {
            freeMovieGrid.replaceChildren();
        }

        freeMovies.forEach(movie => {
            const card = document.createElement("article");
            card.className = "movie-card";

            const image = document.createElement("img");

            image.src = movie.poster_path
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : "images/movie-placeholder.svg";
            image.addEventListener("error", () => {
                image.src = "images/movie-placeholder.svg";
            }, { once: true });

            image.alt = `${movie.title} poster`;
            image.loading = "lazy";

            const info = document.createElement("div");
            info.className = "movie-info";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const year = document.createElement("p");
            year.textContent =
                movie.release_date?.slice(0, 4) || "Unknown";

            const rating = document.createElement("span");
            rating.className = "movie-rating";
            rating.textContent = `★ ${Number(movie.vote_average || 0).toFixed(1)}`;

            const freeLabel = document.createElement("span");
            freeLabel.className = "free-label";
            freeLabel.textContent = "Free streaming available";

            const watchButton = document.createElement("button");
            watchButton.className = "watch-btn providers-btn";
            watchButton.textContent = "Where to Watch";

            watchButton.addEventListener("click", () => {
                showProviders(movie.id, movie.title);
            });

            const trailerButton = document.createElement("button");
            trailerButton.className = "watch-btn trailer-btn";
            trailerButton.textContent = "▶ Watch Trailer";

            trailerButton.addEventListener("click", () => {
                playTrailer(movie.id, movie.title);
            });

            info.append(
                title,
                year,
                rating,
                freeLabel,
                watchButton,
                trailerButton
            );

            card.append(image, info);
            freeMovieGrid.append(card);
        });

        if (freeMovies.length < 20 || freePage >= 500) {
    loadMoreFree.hidden = true;
}

if (freeMovies.length === 0 && freePage === 1) {
    freeMovieGrid.textContent = "No free movies found.";
}

freePage++;

} catch (error) {
    console.error(error);
    alert("Unable to load free movies. Please try again.");
} finally {
    isFreeLoading = false;
    loadMoreFree.disabled = false;
    loadMoreFree.textContent = "Load More Movies";
}
}

loadMoreFree.addEventListener("click", fetchFreeMovies);


const movieSearchInput = document.querySelector("#search");
const searchResults = document.querySelector("#search-results");
const searchMovieGrid = document.querySelector("#search-movie-grid");
const searchHeading = document.querySelector("#search-heading");

let tmdbSearchTimer;
let searchController;

movieSearchInput.addEventListener("input", () => {
    clearTimeout(tmdbSearchTimer);
    searchController?.abort();

    const query = movieSearchInput.value.trim();

    if (!query) {
        searchResults.hidden = true;
        searchMovieGrid.replaceChildren();
        return;
    }

    searchResults.hidden = false;
    searchHeading.textContent = `Search Results for "${query}"`;
    searchMovieGrid.textContent = "Searching movies...";

    tmdbSearchTimer = setTimeout(() => {
        searchModernMovies(query);
    }, 500);
});

async function searchModernMovies(query) {
    const controller = new AbortController();
    searchController = controller;

    try {
        const response = await fetch(
            `/api/movies/search?q=${encodeURIComponent(query)}`,
            { signal: controller.signal }
        );

        if (!response.ok) {
            throw new Error("Search failed");
        }

        const results = await response.json();
        if (controller.signal.aborted) return;

        searchMovieGrid.replaceChildren();

        if (results.length === 0) {
            searchMovieGrid.textContent = "No movies found.";
            return;
        }

        results.forEach(movie => {
            const card = document.createElement("article");
            card.className = "movie-card";

            const image = document.createElement("img");

            image.src = movie.poster_path
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : "images/movie-placeholder.svg";
            image.addEventListener("error", () => {
                image.src = "images/movie-placeholder.svg";
            }, { once: true });

            image.alt = `${movie.title} poster`;
            image.loading = "lazy";

            const info = document.createElement("div");
            info.className = "movie-info";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const year = document.createElement("p");
            year.textContent =
                movie.release_date?.slice(0, 4) || "Unknown";

            const rating = document.createElement("span");
            rating.className = "movie-rating";
            rating.textContent = `★ ${Number(movie.vote_average || 0).toFixed(1)}`;

            const watchButton = document.createElement("button");
            watchButton.className = "watch-btn providers-btn";
            watchButton.textContent = "Where to Watch";

            watchButton.addEventListener("click", () => {
                showProviders(movie.id, movie.title);
            });

            const trailerButton = document.createElement("button");
            trailerButton.className = "watch-btn trailer-btn";
            trailerButton.textContent = "▶ Watch Trailer";

            trailerButton.addEventListener("click", () => {
                playTrailer(movie.id, movie.title);
            });

            info.append(
                title,
                year,
                rating,
                watchButton,
                trailerButton
            );

            card.append(image, info);
            searchMovieGrid.append(card);
        });

    } catch (error) {
        if (error.name === "AbortError") return;

        console.error(error);
        searchMovieGrid.textContent = "Unable to search movies.";
    }
}
fetchLatestMovies();
fetchFreeMovies();



const wikimediaMovieGrid = document.querySelector(
    "#wikimedia-movie-grid"
);

async function fetchWikimediaMovies() {
    wikimediaMovieGrid.textContent = "Loading free movies...";

    try {
        const response = await fetch("/api/movies/wikimedia");

        if (!response.ok) {
            throw new Error("Failed to load Wikimedia movies");
        }

        const movies = await response.json();

        wikimediaMovieGrid.replaceChildren();

        if (movies.length === 0) {
            wikimediaMovieGrid.textContent = "No movies found.";
            return;
        }

        movies.forEach(movie => {
            const card = document.createElement("article");
            card.className = "movie-card";

            const image = document.createElement("img");
            image.src = movie.thumbnail || "images/movie-placeholder.svg";
            image.alt = movie.title;
            image.loading = "lazy";
            image.className = "wikimedia-thumbnail";
            image.addEventListener("error", () => {
                image.src = "images/movie-placeholder.svg";
            }, { once: true });

            const info = document.createElement("div");
            info.className = "movie-info";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const license = document.createElement("span");
            license.className = "free-label";
            license.textContent = movie.license;

            const watchButton = document.createElement("button");
            watchButton.className = "watch-btn";
            watchButton.textContent = "▶ Watch Now";

            watchButton.addEventListener("click", () => {
                playWikimediaMovie(movie);
            });

            const sourceLink = document.createElement("a");
            sourceLink.href = movie.source;
            sourceLink.target = "_blank";
            sourceLink.rel = "noopener noreferrer";
            sourceLink.textContent = "Wikimedia Commons";

            info.append(
                title,
                license,
                watchButton,
                sourceLink
            );

            card.append(image, info);
            wikimediaMovieGrid.append(card);
        });

    } catch (error) {
        console.error(error);

        wikimediaMovieGrid.textContent =
            "Unable to load Wikimedia movies.";
    }
}

fetchWikimediaMovies();

function playWikimediaMovie(movie) {
    playerTitle.textContent = movie.title;

    videoFrame.src = movie.video;

    moviePlayer.showModal();
}



const tubiMovieGrid = document.querySelector("#tubi-movie-grid");
const loadMoreTubi = document.querySelector("#load-more-tubi");

let tubiPage = 1;
let isTubiLoading = false;

async function watchOnTubi(movieId, movieTitle) {
    const searchUrl =
        `https://tubitv.com/search/${encodeURIComponent(movieTitle)}`;

    try {
        const response = await fetch(
            `/api/movies/tubi/${movieId}/link`
        );

        if (!response.ok) {
            window.location.href = searchUrl;
            return;
        }

        const data = await response.json();

        window.location.href = data.link || searchUrl;

    } catch (error) {
        console.error("Unable to retrieve Tubi link:", error);
        window.location.href = searchUrl;
    }
}
async function fetchTubiMovies() {
    if (isTubiLoading) return;

    isTubiLoading = true;
    loadMoreTubi.disabled = true;
    loadMoreTubi.textContent = "Loading...";

    try {
        const response = await fetch(
            `/api/movies/tubi?page=${tubiPage}&category=${encodeURIComponent(selectedGenre)}`
        );
        

        if (!response.ok) {
            throw new Error("Failed to load Tubi movies");
        }

        const movies = await response.json();

        if (tubiPage === 1) {
            tubiMovieGrid.replaceChildren();
        }

        if (movies.length === 0) {
            loadMoreTubi.hidden = true;

            if (tubiPage === 1) {
                tubiMovieGrid.textContent = "No movies found.";
            }

            return;
        }

        movies.forEach(movie => {
            const card = document.createElement("article");
            card.className = "movie-card";

            const image = document.createElement("img");

            image.src = movie.poster_path
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : "images/movie-placeholder.svg";

            image.alt = `${movie.title} poster`;
            image.loading = "lazy";

            image.addEventListener("error", () => {
                image.src = "images/movie-placeholder.svg";
            }, { once: true });

            const info = document.createElement("div");
            info.className = "movie-info";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const year = document.createElement("p");
            year.textContent =
                movie.release_date?.slice(0, 4) || "Unknown";

            const rating = document.createElement("span");
            rating.className = "movie-rating";
            rating.textContent =
                `★ ${Number(movie.vote_average || 0).toFixed(1)}`;

            const freeLabel = document.createElement("span");
            freeLabel.className = "free-label";
            freeLabel.textContent = "Free with ads";

            const watchButton = document.createElement("button");

            watchButton.type = "button";
            watchButton.className = "watch-btn tubi-btn";
            watchButton.textContent = "▶ Watch on Tubi";

            watchButton.addEventListener("click", async () => {
                console.log("Tubi button clicked");
                console.log("Movie ID:", movie.id);

                watchButton.disabled = true;
                watchButton.textContent = "Finding movie...";

                try {
                    await watchOnTubi(movie.id, movie.title);
                } finally {
                    watchButton.disabled = false;
                    watchButton.textContent = "▶ Watch on Tubi";
                }
            });

            info.append(
                title,
                year,
                rating,
                freeLabel,
                watchButton
            );

            card.append(image, info);
            tubiMovieGrid.append(card);
        });

        if (movies.length < 20 || tubiPage >= 500) {
            loadMoreTubi.hidden = true;
        }

        tubiPage++;

    } catch (error) {
        console.error(error);
        alert("Unable to load Tubi movies.");

    } finally {
        isTubiLoading = false;
        loadMoreTubi.disabled = false;
        loadMoreTubi.textContent = "Load More Movies";
    }
}

loadMoreTubi.addEventListener("click", fetchTubiMovies);

fetchTubiMovies();
