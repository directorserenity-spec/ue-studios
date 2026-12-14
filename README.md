# UE Studios

Source for [UE Studios in Limassol](https://uestudios.com.cy/). All 13 routes have English, Greek and Russian editions. The public URLs use the bare domain, with /el/ and /ru/ for Greek and Russian.

## Editing the site

Use Node.js 20 or newer. No npm dependencies are required. Edit the service information and rates in `src/content.mjs`, templates in `build.mjs`, and the matching strings in `src/locales/el.json` and `src/locales/ru.json`. Shared CSS, images and browser code live in `src/assets/`. The [keyword map](SEO-KEYWORDS.md) documents search intent by language. The booking form emails a request to admin@uestudios.com.cy. The studio confirms availability and the final price separately. There is no automatic slot reservation, online payment or customer autoresponder. The plan download is optional and does not send an enquiry.

Work in a branch and open a pull request against main. Run `npm run build && npm run check` for a non-indexable preview. Use an HTTP server pointed at dist to review it. The preview intentionally omits the sitemap.

## SiteGround release

On Linux or macOS with zip and unzip installed, run `npm run release`. The script cleans the build directory, generates the production pages and validates the 39 routes, metadata, links, language alternates, robots rules and sitemap. It produces `releases/ue-studios-siteground.zip` and its SHA-256 checksum. The production files are at the root of that ZIP. Only the generated static files and booking.php belong in the web root. Use a PHP-enabled host.

The GitHub workflow checks pull requests and builds the release on main. Download the artifact for the chosen main commit, unpack the outer GitHub download, and use the inner site ZIP. Verify with `sha256sum -c ue-studios-siteground.zip.sha256` in the same folder. Deployment to SiteGround is manual. A merge alone does not publish to the live domain.

1. Back up the current SiteGround document root and retain the prior release outside public_html. Keep server configuration, certificate challenges and ownership verification files.
2. Upload the site ZIP outside public_html in Site Tools and extract it. Open the extracted folder and copy its contents into the document root of uestudios.com.cy. Do not copy the repository, the enclosing folder or the ZIP into the public site. Check for an existing index.php or rewrite rules that could override index.html before replacing anything.
3. Test the new origin before switching traffic. Verify the homepage, /el/, /ru/, /podcast-studio/, /contact/, an image, /robots.txt and /sitemap.xml. Confirm HTTPS for the bare domain and www. Use the same URLs on subsequent releases. Retain all mail, ownership and DNS verification records.
4. After release, clear the site cache if enabled, repeat the checks publicly and review the sitemap in Search Console. If a release fails, restore the previous backup and check again. For the first transfer, retain the previous host and its DNS values until the switch has settled.

## Booking checks

The preview disables sending and omits the handler. For SiteGround, the production build embeds supported services, prices and translated notices in booking.php. PHP must support mail() and a writable private temporary directory. The fixed sender and only recipient are admin@uestudios.com.cy. Reply-To is the validated customer email address. The handler retains timestamps by hashed address for throttling. Form contents go to the mailbox and are not written to a booking database.

After npm run release, run php -l dist/booking.php and python3 scripts/test_booking.py with PHP CLI and Python 3 installed. The test substitutes a local capture program for sendmail. It never emails a real address. Do not serve the release through a static file server that exposes PHP source. A GET for /booking.php should return 405. After changing email or hosting, submit a labelled test via /contact/ and verify it arrives in the studio inbox. A successful mail handoff alone cannot confirm delivery.
