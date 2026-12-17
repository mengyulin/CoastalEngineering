# 海岸工程 (Coastal Engineering)

## 課程教學網站

以瀏覽器開啟 [課程首頁](docs/index.html) 或 [三維水池共振動畫](docs/basin.html) 即可在本機使用。動畫可切換兩方向各 1–4 階的模態、三維或俯視視圖，並可播放、暫停及拖曳相位。

GitHub Pages 的發布來源使用 `Settings → Pages → Deploy from a branch → master → /docs`。推送網站檔案並完成部署後，學生可由 [海岸工程教學網站](https://mengyulin.github.io/CoastalEngineering/) 進入。

## 說明
此網頁係提供「海岸工程」課程之相關程式、範例、練習等資訊。各資料夾內容說明如下。

## Showcase
使用 Jupyter Notebook 呈現波浪理論與應用之相關 Python 程式碼，依講義章節分類。

### 第三章 微小振幅波理論

* [微小振幅波特性](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_3/1_Small_Amp.ipynb)

* [頻散關係式求解](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_3/2_DispersionEq.ipynb)

* [微小振幅波流場](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_3/3_FlowField.ipynb)

### 第四章 有限振幅波

* [Stokes 波理論](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_4/1_StokesWaves.ipynb)

* [Stokes 波三階解波速](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_4/Stokes3rdWaveSpeed_Exe.ipynb)

* [例題 4.1 Stokes波之波速計算](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_4/Chap_4%20Examples.ipynb)

* [Le Méhauté Diagram (1976)](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_4/le-mehaute-diagram/Le_Mehaute_Diagram.ipynb)

### 第六章 海岸水面之長週期波動

* [三維水池共振 (3D 動畫)](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_6/BasinOscillation_Ani3D.ipynb)

* [三維水池共振 (2D 動畫)](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_6/BasinOscillation_Ani2D.ipynb)

### 第七章 波浪統計與頻率分析

[不規則波的傅立葉分析與波浪頻譜](docs/fft.html) 分為三堂課，每堂 50 分鐘。在本機開啟 HTML 即可使用互動實驗與自我評量。公式由 LaTeX 轉為 MathML，原式保留在各式的 annotation 中。

1. [波浪與頻譜的物理意義](docs/fft-waves.html)
2. [傅立葉級數與波浪重建](docs/fft-series.html)
3. [FFT 與波浪資料分析](docs/fft-analysis.html)

[第七章原講義（PDF）](docs/assets/IrregularWaves_3Ch.pdf) 和兩份水位檔置於網站的 assets 目錄。第三堂也內嵌兩組水位值，以支援離線操作。

* [Fourier Series (Steve Brunton)](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_7/CH02_SEC01_1_FourierSines.ipynb)

* [Fast Fourier Transform: Python Code](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Chap_7/2_FFT.ipynb)

### 期末專題

* [波浪頻譜分析](https://github.com/mengyulin/CoastalEngineering/blob/master/Showcase/Final_Project/FFT/FFT_Examp.ipynb)

## 程式碼的執行方法
上課或回家練習時，有兩種方法可以執行 notebook 中的程式碼：

### 使用電腦中的 Jupyter Notebook
如個人電腦中有安裝 Jupyter Notebook (例如安裝了 Anaconda)，便可將此 Notebook 下載至硬碟，
再用 Jupyter Notebook 開啟。

Anaconda 的安裝教學，可參見此連結：https://simplelearn.tw/anaconda-3-intro-and-installation-guide/

### 使用 Google Colab
點選 `Open in Colab` 按鈕，可使用 Google Colab 開啟此文件。但需要有 Google 的帳號並登入方可執行程式碼。

## Notebook 下載方法

### 下載全部專案
在主頁面，點選 `Code` -> `Download Zip`，可將完整的檔案以壓縮檔下載至電腦硬碟。

### 下載單一 notebook
先進入notebook檔案的頁面，點選右上角的 `Download raw file` 即可下載。

注意：若下載時副檔名被修改，請回復為 `.ipynb`。

```python

```
