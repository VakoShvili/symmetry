# Symmetry

A hero section concept for beauty-themed sites: aesthetic clinics, skin care, fashion and magazines. The demo is a fictional Paris clinic called Symmetry.

**Live demo:** https://vakoshvili.github.io/symmetry/

The photo is cut down the page's centre line. On the right, lines of text rebuild her missing half: each line starts at the cut and ends on her outline. Every line is also a string. Run your cursor across them and they bend and play a note (on phones, scrolling plays them). Use the lyre button at the bottom right to change how the strings feel, what they sound like, and whether they are drawn as text, silk or shimmer.

Static HTML, CSS and vanilla JavaScript. No build step, no framework, no dependencies.

## Run it locally

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173/.

Add these to the address if you need them:

- `?still`: turns off the load animations.
- `?edit`: opens the outline editor, where you can drag her outline and the text reflows live.
- `?tune`: adds extra string settings and a "Copy settings" button.

## About me

Hey, I'm Vako Shvili. I made this page for a tutorial on my YouTube channel, where I show how it was built: [youtube.com/@vako.shvili](https://www.youtube.com/@vako.shvili).

Questions or bugs: please [open an issue](https://github.com/VakoShvili/symmetry/issues). For anything else, email me at [vako@vakoshvili.com](mailto:vako@vakoshvili.com).

## Credits

- **Idea for strings that move and sound under the cursor:** [Chimes](https://marinabudarina.github.io/chimes/) by Marina Budarina. Check her out, she's totally awesome.
- **Strings physics:** inspired by [Liam Egan](https://codepen.io/shubniggurath/pen/ZYpjorm).
- **Serif typeface:** [Reckless](https://displaay.net/typeface/reckless/) by Displaay.
- **Sans typefaces:** [Zalando Sans and Zalando Sans Expanded](https://fonts.google.com/?query=Zalando+Sans), under the SIL Open Font License.

## About the Reckless font

Reckless is a **paid typeface**. Using it in a project, a website included, needs a licence from [Displaay](https://displaay.net/typeface/reckless/).

The font file in this repo (`assets/fonts/reckless-vf-latin.woff2`) is a trial version, used for this demo only. It is not licensed for use in your project. Before you ship anything built from this code, either:

- buy a Reckless web licence from Displaay and use your own licensed files, or
- switch to a free serif by changing `--serif` (and `--serif-axes`) in `assets/css/site.css`.

## Licence

The code (HTML, CSS, JavaScript and the Python scripts) is released under the [MIT License](LICENSE). You're free to use it, change it and use it in commercial work, as long as you keep the copyright notice and licence text with the code.

If you use it in a project, a credit to **Vako Shvili** with a link to this repo or my [YouTube channel](https://www.youtube.com/@vako.shvili) would be much appreciated.

The licence doesn't cover:

- **Fonts** in `assets/fonts/`. Each keeps its own licence: Reckless is a paid font from Displaay (see above); Zalando Sans, Zalando Sans Expanded, Jost and Bodoni Moda are under the SIL Open Font License.
- **Photos** in `assets/img/` (`figure-*.webp` and `vako-*.webp`), including my portrait. All rights reserved: please use your own images.
