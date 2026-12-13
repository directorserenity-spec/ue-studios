# UE Studios

Source for [UE Studios in Limassol](https://uestudios.com.cy/). All 13 routes have English, Greek and Russian editions. The public URLs use the bare domain, with /el/ and /ru/ for Greek and Russian.

## Editing the site

Use Node.js 20 or newer. No npm dependencies are required. Edit the service information and rates in `src/content.mjs`, templates in `build.mjs`, and the matching strings in `src/locales/el.json` and `src/locales/ru.json`. Shared CSS, images and browser code live in `src/assets/`. The [keyword map](SEO-KEYWORDS.md) documents search intent by language. The planner creates a local download. It does not submit personal details or take payments.

Work in a branch and open a pull request against main. Run `npm run build && npm run check` for a non-indexable preview. Use an HTTP server pointed at dist to review it. The preview intentionally omits the sitemap.

## SiteGround release

On Linux or macOS with zip and unzip installed, run `npm run release`. The script cleans the build directory, generates the production pages and validates the 39 routes, metadata, links, language alternates, robots rules and sitemap. It produces `releases/ue-studios-siteground.zip` and its SHA-256 checksum. The production files are at the root of that ZIP. Only generated static files belong in the web root.

The GitHub workflow checks pull requests and builds the release on main. Download the artifact for the chosen main commit, unpack the outer GitHub download, and use the inner site ZIP. Verify with `sha256sum -c ue-studios-siteground.zip.sha256` in the same folder. Deployment to SiteGround is manual. A merge alone does not publish to the live domain.

1. Back up the current SiteGround document root and retain the prior release outside public_html. Keep server configuration, certificate challenges and ownership verification files.
2. Upload the site ZIP outside public_html in Site Tools and extract it. Open the extracted folder and copy its contents into the document root of uestudios.com.cy. Do not copy the repository, the enclosing folder or the ZIP into the public site. Check for an existing index.php or rewrite rules that could override index.html before replacing anything.
3. Test the new origin before switching traffic. Verify the homepage, /el/, /ru/, /podcast-studio/, /contact/, an image, /robots.txt and /sitemap.xml. Confirm HTTPS for the bare domain and www. Use the same URLs on subsequent releases. Retain all mail, ownership and DNS verification records.
4. After release, clear the site cache if enabled, repeat the checks publicly and review the sitemap in Search Console. If a release fails, restore the previous backup and check again. For the first transfer, retain the previous host and its DNS values until the switch has settled.

The initial transfer preserves the existing preview labels, proposed rates and illustrative room images. Changes to booking, wording or prices are separate editorial releases.
