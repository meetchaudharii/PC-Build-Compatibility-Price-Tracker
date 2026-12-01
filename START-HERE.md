# Start here

For step-by-step Windows, macOS, Linux, Docker and GitHub instructions, open **HOW-TO-RUN.txt**. The same operating-system startup commands are also near the beginning of **README.md**.

**Full app:** install Node.js 24+, open a terminal in this folder, run `node server/index.js`, and visit **http://localhost:3000**. The database is created automatically.

**GitHub hosting:** upload the source files to a repository on a `main` branch, then enable **Settings → Pages → GitHub Actions**. The included workflow publishes the frontend.

**Backend:** GitHub Pages cannot run the API/database. Run the included Node server on a host with persistent storage, set `ALLOWED_ORIGINS` to your GitHub Pages origin, and put its HTTPS URL in `config.js`.

The website includes 143 real parts, product photos with zoom, 17 Micro Center U.S. advertised bundles, dark-only design, compatibility checks and a current parts list with JSON import/export. **Compare stores** shows recorded quotes and availability for Amazon, Newegg, Micro Center and other major U.S. retailers. Every product includes store search links where an exact listing or price could not be verified. Keep `images.js`, `shops.js`, `photo.css`, `interface.css` and the included `assets/` folder with the website files.

All **143 parts** were reviewed on **November 23, 2026**. This refresh records **147 dated retailer quotes across 104 models**; **96 models** have a new-condition quote not explicitly reported unavailable. The remaining 47 models retain their dated history or show unverified/unavailable pricing. Inventory and checkout prices still require a retailer check.

See **README.md** for complete deployment, database, update and backup instructions.

The interface has four pages: PC builder, Browse parts, Bundle deals and Price tracker. The fully priced starter is loaded by default. Drafts stay on this device; use Export parts list for a backup.
