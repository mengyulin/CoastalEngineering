(TeX-add-style-hook
 "IrregularWaves_3Ch"
 (lambda ()
   (TeX-add-to-alist 'LaTeX-provided-class-options
                     '(("article" "hidelinks" "a4paper" "12pt")))
   (TeX-add-to-alist 'LaTeX-provided-package-options
                     '(("ulem" "normalem") ("inputenc" "utf8") ("titlesec" "nobottomtitles")))
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "href")
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "hyperimage")
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "hyperbaseurl")
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "nolinkurl")
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "url")
   (add-to-list 'LaTeX-verbatim-macros-with-braces-local "path")
   (add-to-list 'LaTeX-verbatim-macros-with-delims-local "path")
   (TeX-run-style-hooks
    "latex2e"
    "article"
    "art12"
    "graphicx"
    "longtable"
    "wrapfig"
    "rotating"
    "ulem"
    "amsmath"
    "amssymb"
    "capt-of"
    "hyperref"
    "booktabs"
    "inputenc"
    "geometry"
    "titlesec"
    "xeCJK"
    "fontspec"
    "xltxtra"
    "xunicode"
    "biblatex")
   (TeX-add-symbols
    "mybaselinestretch")
   (LaTeX-add-labels
    "sec:org5e02135"
    "sec:org453501b"
    "sec:orgbe1d764"
    "eq:1"
    "eq:2"
    "eq:3"
    "sec:org7cc6aff"
    "eq:4"
    "sec:orga2b9179"
    "eq:5"
    "sec:org9084900"
    "sec:orgfcfd76c"
    "sec:orgdb9657a"
    "eq:6"
    "fig:5_11"
    "sec:orgea8bf55"
    "fig:5_12"
    "sec:orgdc455a0"
    "eq:7"
    "fig:5_13"
    "eq:8"
    "fig:5_14"
    "sec:org99e9c9d"
    "eq:9"
    "eq:10"
    "eq:11"
    "eq:12"
    "sec:org71ae16e"
    "eq:13"
    "eq:14"
    "eq:15"
    "sec:orge86725d"
    "fig:5_16"
    "eq:16"
    "fig:5_17"
    "sec:orgf9042ab"
    "sec:org860babd"
    "sec:orgbd61298"
    "sec:org8cc0721"
    "sec:org96e3905"
    "sec:orgc80568b")
   (LaTeX-add-bibliographies
    "~/Dropbox/org/zotero_mylib"
    "~/Dropbox/org/zotero_temp_mylib"))
 :latex)

