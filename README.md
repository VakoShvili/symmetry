# About

Hey, I'm Vako Shvili. This project was showcased on my YouTube channel: [youtube.com/@vako.shvili](https://www.youtube.com/@vako.shvili).

It's a hero section concept for beauty-themed sites: aesthetic clinics, skin care, fashion and magazines. The demo is a fictional Paris clinic called Symmetry. The layout was inspired by beauty magazines that often feature crazier content layouts compared to web design. 

**Live demo:** https://vakoshvili.github.io/symmetry/

Questions or bugs: please [open an issue](https://github.com/VakoShvili/symmetry/issues). For anything else, email me at [vako@vakoshvili.com](mailto:vako@vakoshvili.com).


## Credits

- The idea for text interaction like strings on a harp was inspired by [Marina Budarina's Chimes](https://marinabudarina.github.io/chimes/). Check her out, she's totally awesome!
- **Strings physics:** inspired by [Liam Egan](https://codepen.io/shubniggurath/pen/ZYpjorm).
- **Serif typeface:** [Reckless](https://displaay.net/typeface/reckless/) by Displaay.
- **Sans typefaces:** [Zalando Sans and Zalando Sans Expanded](https://fonts.google.com/?query=Zalando+Sans), under the SIL Open Font License.

## Run it locally

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173/.

Add these to the address if you need them:

- `?still`: turns off the load animations.
- `?edit`: opens the outline editor, where you can drag her outline and the text reflows live.
- `?tune`: adds extra string settings and a "Copy settings" button.


## About the Reckless font

Reckless is a **paid typeface**. Using it in a project, a website included, needs a licence from [Displaay](https://displaay.net/typeface/reckless/).

The font file in this repo (`assets/fonts/reckless-vf-latin.woff2`) is a trial version, used for this demo only. It is not licensed for use in your project. Before you ship anything built from this code, either:

- buy a Reckless web licence from Displaay and use your own licensed files, or
- switch to a free serif by changing `--serif` (and `--serif-axes`) in `assets/css/site.css`.

## Licence

This project (the HTML, CSS, JavaScript, Python scripts and the AI-generated figure) is released under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/); the full text is in [LICENSE](LICENSE). You're free to share it, change it and use it in commercial work, as long as you give credit to **Vako Shvili**, link to the licence and say if you made changes. A link to this repo or my [YouTube channel](https://www.youtube.com/@vako.shvili) makes a good credit.

The licence doesn't cover:

- **Fonts** in `assets/fonts/`. Each keeps its own licence: Reckless is a paid font from Displaay (see above); Zalando Sans and Zalando Sans Expanded are under the SIL Open Font License.
- **My Photo** in `assets/img/` (`vako-*.webp`).
