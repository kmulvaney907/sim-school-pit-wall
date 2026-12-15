# Sim School | Pit Wall

A static sim racing practice app. No package installs, build step, backend, or credentials are required.

## Publish on GitHub Pages

Pages sites are normally public, even when the repository is private. Do not commit personal lap backups or other sensitive files. This ZIP contains only app source and deployment files.

### Easiest: publish from main

1. Create a GitHub repository such as `sim-school-pit-wall`. On GitHub Free, use a public repository for Pages.
2. Extract the ZIP. Upload its contents (not the ZIP or an enclosing folder) to the root of the repository on `main`. Make sure `index.html` is visible at the root.
3. Under **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/(root)**, then **Save**.
4. Open the URL shown in **Settings → Pages** once the deployment succeeds.

### Alternative: included GitHub Actions workflow

Keep `.github/workflows/pages.yml` in the repository. In **Settings → Pages**, choose **GitHub Actions** instead of branch deployment. In **Actions**, select **Deploy Pit Wall to GitHub Pages** and run it once manually; later pushes to `main` trigger deployment. The workflow publishes only the app assets.

## Local preview

In the extracted directory, run `python3 -m http.server 8000` and open `http://localhost:8000/`.

## Moving an existing lap log

The app keeps each notebook in the browser, scoped to the website address. Moving to GitHub Pages does not copy your log. Open the old app, go to **Log → Rig settings & backup → Download backup**, then choose **Restore backup** on the new site. Restoring replaces that site's notebook. Never upload your backup into the GitHub repository.

[GitHub Pages setup guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
