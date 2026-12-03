
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const API_KEY = process.env.TMDB_API_KEY;
const BASE_URL = "https://api.themoviedb.org/3";

const STREAMING_API_KEY = process.env.STREAMING_API_KEY;

const STREAMING_BASE_URL =
    "https://api.movieofthenight.com/v4";

const tubiDirectLinks = {
    760104: "https://tubitv.com/movies/100050693/x"
};  

async function getTubiLink(movieId) {
    try {
        const url =
            `${STREAMING_BASE_URL}/shows/movie/${movieId}?country=us`;

        const response = await fetch(url, {
            headers: {
                "X-API-Key": STREAMING_API_KEY
            }
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();

        const tubiOption = (
            data.streamingOptions?.us || []
        ).find(option =>
            option.service?.id === "tubi" &&
            option.type === "free"
        );

        return tubiOption?.link || null;

    } catch (error) {
        console.error("Tubi link error:", error);
        return null;
    }
}

const movieGenres = {
    action: 28,
    comedy: 35,
    horror: 27,
    western: 37,
    drama: 18,
    adventure: 12,
    romance: 10749,
    sciencefiction: 878,
    animation: 16,
    thriller: 53
};

function applyGenreFilter(url, category) {
    const genre = String(category || "all").toLowerCase();

    if (Object.hasOwn(movieGenres, genre)) {
        url.searchParams.set(
            "with_genres",
            String(movieGenres[genre])
        );
    }
}

// Serve frontend files safely
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/style.css", (req, res) => {
    res.sendFile(path.join(__dirname, "style.css"));
});

app.get("/script.js", (req, res) => {
    res.sendFile(path.join(__dirname, "script.js"));
});

app.use("/images", express.static(
    path.join(__dirname, "images")
));

// Retrieve latest movies

app.get("/api/movies/latest", async (req, res) => {
    try {
        const url = new URL(`${BASE_URL}/movie/now_playing`);

        url.searchParams.set("api_key", API_KEY);
        url.searchParams.set("language", "en-US");
        url.searchParams.set("region", "US");
        url.searchParams.set("page", "1");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Failed to fetch movies");
        }

        const data = await response.json();

        const category = String(
            req.query.category || "all"
        ).toLowerCase();

        let results = data.results;

        if (Object.hasOwn(movieGenres, category)) {
            results = results.filter(movie =>
                movie.genre_ids.includes(movieGenres[category])
            );
        }

        res.json(results);

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve movies"
        });
    }
});


app.get("/api/movies/:id/trailer", async (req, res) => {
    try {
        const movieId = req.params.id;

        if (!/^\d+$/.test(movieId)) {
            return res.status(400).json({
                message: "Invalid movie ID"
            });
        }

        const url = `${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}&language=en-US`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Failed to retrieve trailer");
        }

        const data = await response.json();

        const trailer = data.results.find(video =>
            video.site === "YouTube" &&
            video.type === "Trailer" &&
            video.official === true
        );

        if (!trailer) {
            return res.status(404).json({
                message: "No official trailer available"
            });
        }

        res.json({
            key: trailer.key,
            name: trailer.name
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve trailer"
        });
    }
});

app.get("/api/movies/tubi/search", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.json([]);
        }

        const searchUrl = new URL(`${BASE_URL}/search/movie`);
        searchUrl.searchParams.set("api_key", API_KEY);
        searchUrl.searchParams.set("query", query);
        searchUrl.searchParams.set("language", "en-US");
        searchUrl.searchParams.set("include_adult", "false");
        searchUrl.searchParams.set("page", "1");

        const searchResponse = await fetch(searchUrl);

        if (!searchResponse.ok) {
            throw new Error("Movie search failed");
        }

        const searchData = await searchResponse.json();
        const tubiMovies = await Promise.all(
            (searchData.results || []).map(async movie => {
                const providersUrl = new URL(
                    `${BASE_URL}/movie/${movie.id}/watch/providers`
                );
                providersUrl.searchParams.set("api_key", API_KEY);

                const providersResponse = await fetch(providersUrl);

                if (!providersResponse.ok) {
                    throw new Error(
                        `Unable to retrieve providers for movie ${movie.id}`
                    );
                }

                const providersData = await providersResponse.json();
                const usProviders = providersData.results?.US || {};
                const freeAndAdProviders = [
                    ...(usProviders.free || []),
                    ...(usProviders.ads || [])
                ];

                return freeAndAdProviders.some(
                    provider => provider.provider_id === 73
                )
                    ? movie
                    : null;
            })
        );

        res.json(tubiMovies.filter(movie => movie !== null));

    } catch (error) {
        console.error("Unable to search Tubi movies:", error);
        res.status(500).json({
            message: "Unable to search Tubi movies"
        });
    }
});


app.get("/api/movies/:id/providers", async (req, res) => {
    try {
        const movieId = req.params.id;

        if (!/^\d+$/.test(movieId)) {
            return res.status(400).json({
                message: "Invalid movie ID"
            });
        }

        const url = `${BASE_URL}/movie/${movieId}/watch/providers?api_key=${API_KEY}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Failed to retrieve providers");
        }

        const data = await response.json();

        const providers = data.results.US || {};

        res.json({
            free: providers.free || [],
            ads: providers.ads || [],
            subscription: providers.flatrate || [],
            rent: providers.rent || [],
            buy: providers.buy || [],
            link: providers.link || null
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve streaming providers"
        });
    }
});

app.get("/api/movies/free", async (req, res) => {
    try {
        const url = new URL(`${BASE_URL}/discover/movie`);

        url.searchParams.set("api_key", API_KEY);
        url.searchParams.set("language", "en-US");
        url.searchParams.set("watch_region", "US");
        url.searchParams.set("with_watch_monetization_types", "free|ads");
        url.searchParams.set("sort_by", "popularity.desc");
        url.searchParams.set("include_adult", "false");
        const page = Math.min(
            500,
            Math.max(1, parseInt(req.query.page, 10) || 1)
        );

        url.searchParams.set("page", String(page));
        const tubiGenres = {
            action: 28,
            comedy: 35,
            horror: 27,
            western: 37,
            drama: 18,
            adventure: 12,
            romance: 10749,
            sciencefiction: 878,
            animation: 16,
            thriller: 53,
            documentary: 99
        };

        const category = String(req.query.category || "all")
            .toLowerCase()
            .trim();

        if (Object.hasOwn(tubiGenres, category)) {
            url.searchParams.set(
                "with_genres",
                String(tubiGenres[category])
            );
        }

        console.log("Tubi category:", category);
        console.log("Tubi genre ID:", url.searchParams.get("with_genres"));

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Failed to retrieve free movies");
        }

        const data = await response.json();

        console.table(
            data.results.map(movie => ({
                title: movie.title,
                genres: movie.genre_ids.join(", ")
            }))
        );

        res.json(data.results);

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve free movies"
        });
    }
});


app.get("/api/movies/search", async (req, res) => {
    try {
        const query = String(req.query.q || "").trim();

        if (!query) {
            return res.json([]);
        }

        const url = new URL(`${BASE_URL}/search/movie`);

        url.searchParams.set("api_key", API_KEY);
        url.searchParams.set("query", query);
        url.searchParams.set("language", "en-US");
        url.searchParams.set("include_adult", "false");
        url.searchParams.set("page", "1");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Search failed");
        }

        const data = await response.json();

        res.json(data.results);

    } catch (error) {
        res.status(500).json({
            message: "Unable to search movies"
        });
    }
});


app.get("/api/movies/category/:genre", async (req, res) => {
    try {
        const category = req.params.genre.toLowerCase();

        const url = new URL(`${BASE_URL}/discover/movie`);

        url.searchParams.set("api_key", API_KEY);
        url.searchParams.set("language", "en-US");
        url.searchParams.set("sort_by", "popularity.desc");
        url.searchParams.set("include_adult", "false");
        url.searchParams.set("page", "1");

        if (category !== "all") {
            if (!Object.hasOwn(movieGenres, category)) {
                return res.status(400).json({
                    message: "Invalid movie category"
                });
            }
        }

        applyGenreFilter(url, category);

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Unable to retrieve movies");
        }

        const data = await response.json();

        res.json(data.results);

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve category movies"
        });
    }
});

// Start the server

app.get("/api/movies/wikimedia", async (req, res) => {
    try {
        const url = new URL(
            "https://commons.wikimedia.org/w/api.php"
        );

        url.searchParams.set("action", "query");
        url.searchParams.set("generator", "search");
        url.searchParams.set("gsrsearch", "Charlie Chaplin filetype:video");
        url.searchParams.set("gsrnamespace", "6");
        url.searchParams.set("gsrlimit", "20");
        url.searchParams.set("prop", "imageinfo");
        url.searchParams.set("iiprop", "url|mime|extmetadata");
        url.searchParams.set("iiurlwidth", "400");
        url.searchParams.set("format", "json");
        url.searchParams.set("formatversion", "2");

        const response = await fetch(url, {
            headers: {
                "User-Agent": "MovieStream/1.0 (Educational project)"
            }
        });

        if (!response.ok) {
            throw new Error("Failed to fetch Wikimedia movies");
        }

        
const data = await response.json();

const pages = data.query?.pages || [];

const movies = pages
    .filter(page => {
        const info = page.imageinfo?.[0];

        return (
            info &&
            info.mime === "video/webm" &&
            info.extmetadata?.License?.value === "pd" &&
            info.extmetadata?.Copyrighted?.value === "False" &&
            info.extmetadata?.Restrictions?.value === ""
        );
    })
    .map(page => {
        const info = page.imageinfo[0];

        return {
            id: page.pageid,
            title: page.title
                .replace(/^File:/, "")
                .replace(/\.webm$/i, ""),
            thumbnail: info.thumburl || null,    
            video: info.url,
            license: "Public Domain",
            source: info.descriptionurl,
            provider: "Wikimedia Commons"
        };
    });

res.json(movies);


    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to retrieve Wikimedia movies"
        });
    }
});

app.get("/api/movies/tubi", async (req, res) => {
    try {
        const url = new URL(`${BASE_URL}/discover/movie`);

        url.searchParams.set("api_key", API_KEY);
        url.searchParams.set("language", "en-US");
        url.searchParams.set("watch_region", "US");
        url.searchParams.set("with_watch_providers", "73");
        url.searchParams.set("with_watch_monetization_types", "free|ads");
        url.searchParams.set("primary_release_date.gte", "2020-01-01");
        url.searchParams.set("sort_by", "popularity.desc");
        url.searchParams.set("include_adult", "false");
        const page = Math.min(
            500,
            Math.max(1, parseInt(req.query.page, 10) || 1)
        );

        url.searchParams.set("page", String(page));
        const response = await fetch(url);
        applyGenreFilter(url, req.query.category);

        if (!response.ok) {
            throw new Error("Failed to retrieve Tubi movies");
        }

        const data = await response.json();

        const movies = (data.results || []).map(movie => ({
            ...movie,
            tubi_url: tubiDirectLinks[movie.id] || null
        }));

        res.json(movies);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load Tubi movies"
        });
    }
});


app.get("/api/streaming/test", async (req, res) => {
    try {
        const url =
            `${STREAMING_BASE_URL}/shows/movie/760104?country=us`;

        const response = await fetch(url, {
            headers: {
                "X-API-Key": STREAMING_API_KEY
            }
        });

        if (!response.ok) {
            return res.status(response.status).json({
                message: "Streaming API request failed",
                status: response.status
            });
        }

        const data = await response.json();

        const tubiOptions = (
            data.streamingOptions?.us || []
        ).filter(option => option.service?.id === "tubi");

        res.json({
            title: data.title,
            tmdbId: data.tmdbId,
            tubiOptions: tubiOptions
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to connect to Streaming API"
        });
    }
});


// Tubi link cache
const tubiLinkCache = new Map();
const CACHE_DURATION = 60 * 60 * 1000;

// Retrieve and cache direct Tubi links
async function getTubiLink(movieId) {
    const cacheKey = String(movieId);

    const cached = tubiLinkCache.get(cacheKey);

    if (cached && Date.now() < cached.expiresAt) {
        console.log("Tubi cache HIT:", movieId);
        return cached.link;
    }

    try {
        console.log("Tubi cache MISS:", movieId);

        const url =
            `${STREAMING_BASE_URL}/shows/movie/${movieId}?country=us`;

        const response = await fetch(url, {
            headers: {
                "X-API-Key": STREAMING_API_KEY
            }
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();

        const tubiOption = (
            data.streamingOptions?.us || []
        ).find(option =>
            option.service?.id === "tubi" &&
            option.type === "free"
        );

        const link = tubiOption?.link || null;

        if (link) {
            const expiresAt = Math.min(
                Date.now() + CACHE_DURATION,
                tubiOption.expiresOn
                    ? tubiOption.expiresOn * 1000
                    : Infinity
            );

            tubiLinkCache.set(cacheKey, {
                link: link,
                expiresAt: expiresAt
            });
        }

        return link;

    } catch (error) {
        console.error("Tubi link error:", error);
        return null;
    }
}

// API route for direct Tubi movie links
app.get("/api/movies/tubi/:id/link", async (req, res) => {
    const movieId = req.params.id;

    if (!/^\d+$/.test(movieId)) {
        return res.status(400).json({
            message: "Invalid movie ID"
        });
    }

    const link = await getTubiLink(movieId);

    if (!link) {
        return res.status(404).json({
            message: "Tubi link unavailable"
        });
    }

    res.json({
        movieId: movieId,
        link: link
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

