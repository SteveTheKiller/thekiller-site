<p align="center">
  <a href="https://thekiller.net"><img src="https://thekiller.net/og-image.jpg" alt="Steve the Killer: Software, Blog, Photos" width="640"></a>
</p>

The source code for thekiller.net, my personal site, with my software, my blog, and my photos.

Built with [Hugo](https://gohugo.io) and the [Terminal theme](https://github.com/panr/hugo-theme-terminal).  
Deployed via GitHub Actions to GitHub Pages.

The software page is synchronized before every deployment. `scripts/sync-software.py`
reads the latest GitHub release for each app, counts its languages and themes, records
the size of the Windows EXE, and downloads the selected screenshots from the app's
website or repository. The workflow also runs hourly as a backup, and most of my app
release scripts request an immediate refresh after publishing a release.
