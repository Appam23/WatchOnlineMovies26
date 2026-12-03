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

let selectedCategory = "All";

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
const moviesPerPage = 20;
let isLoading = false;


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
        "Fantasy"
    ];

    return categories.find(category =>
        metadata.includes(category.toLowerCase())
    ) || "Uncategorized";
}

function isAdultMovie(movie) {
    return [
        movie.title,
        movie.subject,
        movie.description
    ].join(" ").toLowerCase().includes("adult");
}

async function fetchMovies() {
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
            .filter(movie =>
                movie.identifier &&
                movie.title &&
                !isAdultMovie(movie)
            )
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
        loadMoreButton.disabled = false;
        loadMoreButton.textContent = "Load More Movies";
    }
}

loadMoreButton.addEventListener("click", fetchMovies);

async function selectCategory(button) {
    if (isFreeLoading || isLoading) return;

    selectedGenre = button.dataset.category.toLowerCase();

    categoryButtons.forEach(btn => {
        btn.classList.remove("active");
        btn.setAttribute("aria-pressed", "false");
    });

    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");

    selectedCategory = button.dataset.category;

    currentPage = 1;
    movies = [];
    loadMoreButton.hidden = false;

    tubiPage = 1;
    freePage = 1;
    tubiMovieGrid.replaceChildren();
    freeMovieGrid.replaceChildren();

    loadMoreTubi.hidden = false;
    loadMoreFree.hidden = false;
    fetchTubiMovies();

    await Promise.all([fetchMovies(), fetchFreeMovies(), fetchLatestMovies()]);
}

categoryButtons.forEach(button => {
    button.addEventListener("click", async () => {
        if (isFreeLoading || isLoading) return;

        await selectCategory(button);
    });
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
const movieSearchForm = document.querySelector("#movie-search-form");
const searchResults = document.querySelector("#search-results");
const searchMovieGrid = document.querySelector("#search-movie-grid");
const searchHeading = document.querySelector("#search-heading");

let tmdbSearchTimer;
let searchController;

function updateMovieSearch(query, immediate = false) {
    clearTimeout(tmdbSearchTimer);
    searchController?.abort();

    if (!query) {
        searchResults.hidden = true;
        searchMovieGrid.replaceChildren();
    } else {
        searchResults.hidden = false;
        searchHeading.textContent = `Search Results for "${query}"`;
        searchMovieGrid.textContent = "Searching movies...";

        if (immediate) {
            searchModernMovies(query);
        } else {
            tmdbSearchTimer = setTimeout(() => {
                searchModernMovies(query);
            }, 500);
        }
    }
}

movieSearchInput.addEventListener("input", () => {
    updateMovieSearch(movieSearchInput.value.trim());
});

movieSearchForm.addEventListener("submit", event => {
    event.preventDefault();
    updateMovieSearch(movieSearchInput.value.trim(), true);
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
const tubiSearchForm = document.querySelector("#tubi-search-form");
const tubiSearchInput = document.querySelector("#tubi-search");
const tubiSearchStatus = document.querySelector("#tubi-search-status");
const tubiSearchResults = document.querySelector("#tubi-search-results");
const savedTubiMovieGrid = document.querySelector(
    "#saved-tubi-movie-grid"
);
const watchLaterEmpty = document.querySelector("#watch-later-empty");
const savedTubiMoviesKey = "movieStreamSavedTubiMovies";
let savedTubiMovies = JSON.parse(
    localStorage.getItem(savedTubiMoviesKey) || "[]"
);

let tubiPage = 1;
let isTubiLoading = false;
let hasMoreTubiMovies = true;
let tubiSearchTimer;
let tubiSearchController;

function updateTubiSearch(query, immediate = false) {
    clearTimeout(tubiSearchTimer);
    tubiSearchController?.abort();

    tubiMovieGrid.hidden = Boolean(query);
    tubiSearchResults.hidden = !query;
    loadMoreTubi.hidden = Boolean(query) || !hasMoreTubiMovies;

    if (!query) {
        tubiSearchStatus.hidden = true;
        tubiSearchResults.replaceChildren();
        return;
    }

    tubiSearchStatus.hidden = false;
    tubiSearchStatus.textContent = "Searching Tubi movies...";
    tubiSearchResults.replaceChildren();

    if (immediate) {
        searchTubiMovies(query);
    } else {
        tubiSearchTimer = setTimeout(() => {
            searchTubiMovies(query);
        }, 500);
    }
}

tubiSearchInput.addEventListener("input", () => {
    updateTubiSearch(tubiSearchInput.value.trim());
});

tubiSearchForm.addEventListener("submit", event => {
    event.preventDefault();
    updateTubiSearch(tubiSearchInput.value.trim(), true);
});

async function searchTubiMovies(query) {
    const controller = new AbortController();
    tubiSearchController = controller;

    try {
        const response = await fetch(
            `/api/movies/tubi/search?q=${encodeURIComponent(query)}`,
            { signal: controller.signal }
        );

        if (!response.ok) {
            throw new Error("Tubi movie search failed");
        }

        const movies = await response.json();
        if (controller.signal.aborted) return;

        if (movies.length === 0) {
            tubiSearchStatus.textContent =
                "No movies found on Tubi for that search.";
            return;
        }

        movies.forEach(movie => {
            tubiSearchResults.append(createTubiMovieCard(movie));
        });
        tubiSearchStatus.textContent =
            `${movies.length} Tubi movie${movies.length === 1 ? "" : "s"} found.`;

    } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Unable to search Tubi movies:", error);
        tubiSearchStatus.textContent = "Unable to search Tubi movies.";
    }
}

function renderSavedTubiMovies() {
    savedTubiMovieGrid.replaceChildren();
    watchLaterEmpty.hidden = savedTubiMovies.length > 0;

    savedTubiMovies.forEach(movie => {
        savedTubiMovieGrid.append(createTubiMovieCard(movie, true));
    });
}

function toggleSavedTubiMovie(movie) {
    const alreadySaved = savedTubiMovies.some(
        savedMovie => savedMovie.id === movie.id
    );
    const updatedMovies = alreadySaved
        ? savedTubiMovies.filter(savedMovie => savedMovie.id !== movie.id)
        : [
            ...savedTubiMovies,
            {
                id: movie.id,
                title: movie.title,
                release_date: movie.release_date,
                poster_path: movie.poster_path,
                vote_average: movie.vote_average
            }
        ];

    try {
        localStorage.setItem(
            savedTubiMoviesKey,
            JSON.stringify(updatedMovies)
        );
    } catch (error) {
        console.error("Unable to save Tubi movie for later:", error);
        alert("Unable to save this movie. Please check your browser storage.");
        return;
    }

    savedTubiMovies = updatedMovies;
    renderSavedTubiMovies();

    document.querySelectorAll(".save-tubi-movie").forEach(button => {
        const isSaved = savedTubiMovies.some(
            savedMovie => savedMovie.id === Number(button.dataset.movieId)
        );
        button.textContent = isSaved
            ? "Remove from Watch Later"
            : "Save for Later";
    });
}

function createTubiMovieCard(movie, isSavedView = false) {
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
    year.textContent = movie.release_date?.slice(0, 4) || "Unknown";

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
        watchButton.disabled = true;
        watchButton.textContent = "Finding movie...";

        try {
            await watchOnTubi(movie.id, movie.title);
        } finally {
            watchButton.disabled = false;
            watchButton.textContent = "▶ Watch on Tubi";
        }
    });

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "watch-btn tubi-btn";

    if (isSavedView) {
        saveButton.textContent = "Remove from Watch Later";
    } else {
        saveButton.classList.add("save-tubi-movie");
        saveButton.dataset.movieId = String(movie.id);
        saveButton.textContent = savedTubiMovies.some(
            savedMovie => savedMovie.id === movie.id
        )
            ? "Remove from Watch Later"
            : "Save for Later";
    }

    saveButton.addEventListener("click", () => {
        toggleSavedTubiMovie(movie);
    });

    info.append(
        title,
        year,
        rating,
        freeLabel,
        watchButton,
        saveButton
    );

    card.append(image, info);
    return card;
}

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
            hasMoreTubiMovies = false;
            loadMoreTubi.hidden = true;

            if (tubiPage === 1) {
                tubiMovieGrid.textContent = "No movies found.";
            }

            return;
        }

        movies.forEach(movie => {
            tubiMovieGrid.append(createTubiMovieCard(movie));
        });

        if (movies.length < 20 || tubiPage >= 500) {
            hasMoreTubiMovies = false;
        }

        tubiPage++;
        loadMoreTubi.hidden =
            Boolean(tubiSearchInput.value.trim()) || !hasMoreTubiMovies;

    } catch (error) {
        console.error(error);
        alert("Unable to load Tubi movies.");

    } finally {
        isTubiLoading = false;
        loadMoreTubi.disabled = false;
        loadMoreTubi.textContent = "Load More Movies";
    }
}

renderSavedTubiMovies();
loadMoreTubi.addEventListener("click", fetchTubiMovies);

fetchTubiMovies();
