/**
 * 河北滏运中学（冀州滏运中学）高写实程序化 PBR 纹理与建筑材质库
 * - 1024px 高精度红砖（含真实灰缝、砖色渐变、风化微噪点、凹凸与粗糙度贴图）
 * - 干挂米黄石材、花岗岩广场拼花、镂空石材花窗、草坪植草砖、柏油路标线、水波法线
 * - 高清中文字牌匾与实时时钟表盘
 */
(function (global) {
  'use strict';

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function makeRand(seedInit) {
    var s = seedInit || 1337;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function configureTexture(canvas, repeatX, repeatY, isColor) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    if (isColor !== false) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // 1. 写实清华红砖 PBR 纹理组（精准还原实拍图 1/2/3/4/5 中的温润陶土砖红色）
  function createRedBrickTextures() {
    var size = 1024;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var bumpC = makeCanvas(size, size);
    var bCtx = bumpC.getContext('2d');
    var roughC = makeCanvas(size, size);
    var rCtx = roughC.getContext('2d');

    // 真实灰暖色砂浆底色
    ctx.fillStyle = '#c4b6a7';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#f0f0f0';
    rCtx.fillRect(0, 0, size, size);

    var rows = 24;
    var cols = 12;
    var rowH = size / rows;
    var colW = size / cols;
    // 实拍图采样：柔和温暖的陶土砖红，偏哑光不刺眼
    var palette = [
      '#b26252', '#a8594a', '#ba6a58', '#9e5143',
      '#b66654', '#a55849', '#bf705e', '#994e40'
    ];
    var rand = makeRand(202601);

    for (var r = 0; r < rows; r++) {
      var offset = (r % 2) * (colW * 0.5);
      for (var k = -1; k <= cols; k++) {
        var x = k * colW + offset;
        var y = r * rowH;
        var mortar = 2.6;
        var bw = colW - mortar * 2;
        var bh = rowH - mortar * 2;

        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x + mortar, y + mortar, bw, bh);

        // 砖体顶部微受光边与底部微阴影，形成立体砖面
        ctx.fillStyle = 'rgba(255, 240, 226, ' + (0.04 + rand() * 0.05) + ')';
        ctx.fillRect(x + mortar, y + mortar, bw, 3);
        ctx.fillStyle = 'rgba(35, 14, 10, ' + (0.07 + rand() * 0.07) + ')';
        ctx.fillRect(x + mortar, y + rowH - mortar - 3, bw, 3);

        // 砖面细微矿物颗粒
        for (var d = 0; d < 6; d++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,220,0.06)' : 'rgba(55,20,14,0.08)';
          ctx.fillRect(
            x + mortar + rand() * (bw - 6),
            y + mortar + rand() * (bh - 4),
            2 + rand() * 6,
            2 + rand() * 3
          );
        }

        // 凹凸与粗糙度变化
        var bv = Math.floor(175 + rand() * 65);
        bCtx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
        bCtx.fillRect(x + mortar, y + mortar, bw, bh);

        var rv = Math.floor(185 + rand() * 45);
        rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
        rCtx.fillRect(x + mortar, y + mortar, bw, bh);
      }
    }

    // 柔和雨水微痕与环境光遮蔽色差（打破电脑贴图呆板感）
    var weatherGrad = ctx.createLinearGradient(0, 0, 0, size);
    weatherGrad.addColorStop(0, 'rgba(35, 22, 18, 0.08)');
    weatherGrad.addColorStop(0.15, 'rgba(0, 0, 0, 0)');
    weatherGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0)');
    weatherGrad.addColorStop(1, 'rgba(30, 20, 15, 0.12)');
    ctx.fillStyle = weatherGrad;
    ctx.fillRect(0, 0, size, size);

    return {
      map: configureTexture(c, 2, 2, true),
      bumpMap: configureTexture(bumpC, 2, 2, false),
      roughnessMap: configureTexture(roughC, 2, 2, false)
    };
  }

  // 2. 暖米黄干挂石材纹理（校门、转角门厅、石材线条）
  function createSandstoneTextures() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var bumpC = makeCanvas(size, size);
    var bCtx = bumpC.getContext('2d');

    ctx.fillStyle = '#c4b8a3';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, 0, size, size);

    var rows = 8, cols = 4;
    var rh = size / rows, cw = size / cols;
    var shades = ['#e8decb', '#e2d6bf', '#ede4d2', '#dcd0b8', '#e5dac5'];
    var rand = makeRand(9001);

    for (var r = 0; r < rows; r++) {
      var ox = (r % 2) * (cw * 0.5);
      for (var k = -1; k <= cols; k++) {
        var x = k * cw + ox, y = r * rh;
        ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        // 细微石材纹路
        for (var s = 0; s < 5; s++) {
          ctx.fillStyle = 'rgba(130, 115, 92, 0.05)';
          ctx.fillRect(x + 4, y + 4 + rand() * (rh - 10), cw - 8, 2);
        }
        var bv = Math.floor(195 + rand() * 40);
        bCtx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
        bCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      }
    }
    return {
      map: configureTexture(c, 2, 2, true),
      bumpMap: configureTexture(bumpC, 2, 2, false)
    };
  }

  // 3. 雕花汉白玉 / 青白花岗岩纹理（汉白玉拱桥与池岸栏板）
  function createMarbleTextures() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var bumpC = makeCanvas(size, size);
    var bCtx = bumpC.getContext('2d');

    ctx.fillStyle = '#e7e6e1';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#b0b0b0';
    bCtx.fillRect(0, 0, size, size);

    var rand = makeRand(404);
    for (var i = 0; i < 650; i++) {
      var v = Math.floor(195 + rand() * 52);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 4) + ',0.22)';
      ctx.fillRect(rand() * size, rand() * size, 4 + rand() * 24, 2 + rand() * 8);
    }
    // 轻微水渍风化（贴合图 5 真实石拱桥质感）
    var g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.75, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(85,95,80,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    return {
      map: configureTexture(c, 2, 2, true),
      bumpMap: configureTexture(bumpC, 2, 2, false)
    };
  }

  // 4. 镂空装饰花窗纹理（阳光体育馆红砖翼楼、知新楼转角、餐厅端头实拍核心元素！）
  function createLatticeGrilleTexture() {
    var size = 256;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    // 背后深邃阴影
    ctx.fillStyle = '#2b2421';
    ctx.fillRect(0, 0, size, size);

    // 暖灰石材中式几何回纹镂空花格
    ctx.strokeStyle = '#c8baa6';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    var step = 64;
    ctx.lineWidth = 6;
    for (var y = 0; y < size; y += step) {
      for (var x = 0; x < size; x += step) {
        ctx.strokeRect(x + 8, y + 8, step - 16, step - 16);
        // 菱形/回纹交叉
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y + 6);
        ctx.lineTo(x + step - 6, y + step / 2);
        ctx.lineTo(x + step / 2, y + step - 6);
        ctx.lineTo(x + 6, y + step / 2);
        ctx.closePath();
        ctx.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  // 5. 建筑反光蓝玻璃贴图（带室内窗帘隐约层次与细腻天光渐变，配合 HDR 环境反射极其真实）
  function createArchGlassTexture() {
    var w = 512, h = 512;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    var em = makeCanvas(w, h);
    var eCtx = em.getContext('2d');

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#5a97cc');
    grad.addColorStop(0.38, '#386f9e');
    grad.addColorStop(0.75, '#254a6b');
    grad.addColorStop(1, '#1a3247');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 柔和白云倒影斜纹
    ctx.fillStyle = 'rgba(235, 246, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(w, 175);
    ctx.lineTo(w, 260);
    ctx.lineTo(0, 125);
    ctx.closePath();
    ctx.fill();

    // 极微妙室内百叶窗与黑板隐约透视感
    ctx.fillStyle = 'rgba(15, 24, 34, 0.22)';
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    // 夜景教室温暖灯光自发光贴图
    var eGrad = eCtx.createLinearGradient(0, 0, 0, h);
    eGrad.addColorStop(0, '#fff0c8');
    eGrad.addColorStop(0.6, '#f6be6e');
    eGrad.addColorStop(1, '#b57b3c');
    eCtx.fillStyle = eGrad;
    eCtx.fillRect(0, 0, w, h);

    return {
      map: configureTexture(c, 1, 1, true),
      emissiveMap: configureTexture(em, 1, 1, true)
    };
  }

  // 6. 屋顶蓝色光伏太阳能板纹理
  function createSolarPanelTexture() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4d8f';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#87b8eb';
    ctx.lineWidth = 2;
    for (var x = 0; x <= 256; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (var y = 0; y <= 256; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    ctx.strokeStyle = '#dde7f0';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
    return configureTexture(c, 4, 3, true);
  }

  // 7. 校园广场花岗岩铺装纹理（含细腻石材斑点与拼缝）
  function createPlazaTileTexture() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rand = makeRand(777);

    ctx.fillStyle = '#cfc9be';
    ctx.fillRect(0, 0, size, size);

    var step = 64;
    for (var y = 0; y < size; y += step) {
      for (var x = 0; x < size; x += step) {
        var tone = ((x / step + y / step) % 2 === 0) ? 222 : 213;
        var jitter = Math.floor((rand() - 0.5) * 8);
        ctx.fillStyle = 'rgb(' + (tone + jitter) + ',' + (tone - 4 + jitter) + ',' + (tone - 12 + jitter) + ')';
        ctx.fillRect(x + 1.5, y + 1.5, step - 3, step - 3);
      }
    }
    // 细微花岗岩矿物点
    for (var i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(60,55,50,0.08)';
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
    return configureTexture(c, 16, 28, true);
  }

  // 8. 中轴中心广场暖赭石拼花方砖纹理（还原航拍图 2 中心广场特色暖黄色铺装！）
  function createCentralSquarePatternTexture() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#d4b895';
    ctx.fillRect(0, 0, size, size);
    // 外圈深棕花岗岩收边
    ctx.strokeStyle = '#7e6954';
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    // 内圈浅米石材回字框
    ctx.strokeStyle = '#e8dcc7';
    ctx.lineWidth = 14;
    ctx.strokeRect(46, 46, size - 92, size - 92);
    // 十字轴线与对角线铺装纹样
    ctx.strokeStyle = '#c19f78';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(46, size / 2); ctx.lineTo(size - 46, size / 2);
    ctx.moveTo(size / 2, 46); ctx.lineTo(size / 2, size - 46);
    ctx.stroke();

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  // 9. 体育馆广场植草砖纹理（还原实景图 4 右下角透水植草砖细节！）
  function createGrassGridPaverTexture() {
    var size = 256;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa09a';
    ctx.fillRect(0, 0, size, size);
    var step = 32;
    for (var y = 0; y < size; y += step) {
      for (var x = 0; x < size; x += step) {
        ctx.fillStyle = '#536d45';
        ctx.fillRect(x + 6, y + 6, step - 12, step - 12);
      }
    }
    return configureTexture(c, 8, 8, true);
  }

  // 10. 写实柏油沥青路面纹理（颗粒感）
  function createAsphaltTexture() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rand = makeRand(31415);
    ctx.fillStyle = '#484d54';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 4000; i++) {
      var v = Math.floor(58 + rand() * 38);
      ctx.fillStyle = 'rgb(' + v + ',' + (v + 2) + ',' + (v + 5) + ')';
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
    return configureTexture(c, 12, 12, true);
  }

  // 11. 写实草坪纹理（柔和自然色差，告别单调纯绿块）
  function createGrassTexture() {
    var size = 512;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rand = makeRand(555);
    ctx.fillStyle = '#5e8846';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 3800; i++) {
      var g = Math.floor(110 + rand() * 48);
      var r = Math.floor(72 + rand() * 38);
      var b = Math.floor(52 + rand() * 28);
      ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',0.38)';
      ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 6, 3 + rand() * 6);
    }
    return configureTexture(c, 18, 18, true);
  }

  // 12. 校门外黄色禁停网格线纹理（还原航拍实景校门前道路标线）
  function createYellowGridTexture() {
    var size = 256;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = '#e5b93b';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, size - 8, size - 8);
    ctx.lineWidth = 5;
    for (var i = -size; i < size * 2; i += 36) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + size, 0); ctx.lineTo(i, size); ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // 13. 400 米标准操场（塑胶跑道 + 条纹绿茵足球场）
  function createStadiumTexture() {
    var c = makeCanvas(1024, 1024);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ccc8c0';
    ctx.fillRect(0, 0, 1024, 1024);

    function roundRectPath(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    roundRectPath(110, 60, 804, 904, 402);
    ctx.fillStyle = '#b4483a';
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      var inset = i * 16;
      roundRectPath(110 + inset, 60 + inset, 804 - inset * 2, 904 - inset * 2, 402 - inset);
      ctx.stroke();
    }

    ctx.save();
    roundRectPath(240, 190, 544, 644, 272);
    ctx.clip();
    for (var s = 0; s < 16; s++) {
      ctx.fillStyle = (s % 2 === 0) ? '#3f8442' : '#4a944d';
      ctx.fillRect(240, 190 + s * 42, 544, 42);
    }
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(300, 250, 424, 524);
    ctx.beginPath(); ctx.moveTo(300, 512); ctx.lineTo(724, 512); ctx.stroke();
    ctx.beginPath(); ctx.arc(512, 512, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(402, 250, 220, 86);
    ctx.strokeRect(402, 688, 220, 86);

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  // 14. 室外标准篮球场纹理（红绿撞色，贴合卫星航拍实景）
  function createBasketballCourtTexture() {
    var c = makeCanvas(256, 512);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#a84c3d';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#367554';
    ctx.fillRect(16, 20, 224, 472);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 20, 224, 472);
    ctx.beginPath(); ctx.moveTo(16, 256); ctx.lineTo(240, 256); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 256, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a84c3d';
    ctx.fillRect(88, 20, 80, 92);
    ctx.strokeRect(88, 20, 80, 92);
    ctx.fillRect(88, 400, 80, 92);
    ctx.strokeRect(88, 400, 80, 92);

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // 15. 建筑高清中文牌匾与对联纹理
  function createSignTexture(options) {
    var w = options.width || 512;
    var h = options.height || 128;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    if (options.bg && options.bg !== 'transparent') {
      ctx.fillStyle = options.bg;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.clearRect(0, 0, w, h);
    }

    if (options.border) {
      ctx.strokeStyle = options.border;
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }

    ctx.fillStyle = options.color || '#f4cb6b';
    ctx.font = (options.weight || 'bold') + ' ' + (options.fontSize || 58) + 'px "STKaiti", "KaiTi", "FangSong", "SimSun", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (options.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.52)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;
    }

    if (options.vertical) {
      var chars = options.text.split('');
      var step = (h - 32) / Math.max(chars.length, 1);
      for (var i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], w / 2, 16 + step * (i + 0.5));
      }
    } else {
      var text = options.text;
      if (options.letterSpacing) {
        var letters = text.split('');
        var total = (letters.length - 1) * options.letterSpacing;
        var startX = w / 2 - total / 2;
        for (var j = 0; j < letters.length; j++) {
          ctx.fillText(letters[j], startX + j * options.letterSpacing, h / 2);
        }
      } else {
        ctx.fillText(text, w / 2, h / 2);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  // 16. 钟楼高精细圆形表盘纹理
  function createClockDialTexture() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#f2efe8';
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#6c727a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a0a6ae';
    ctx.stroke();

    for (var i = 0; i < 60; i++) {
      var ang = (i / 60) * Math.PI * 2;
      var isHour = (i % 5 === 0);
      var inner = isHour ? (i % 15 === 0 ? 80 : 88) : 98;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * inner, 128 + Math.sin(ang) * inner);
      ctx.lineTo(128 + Math.cos(ang) * 106, 128 + Math.sin(ang) * 106);
      ctx.lineWidth = isHour ? (i % 15 === 0 ? 6 : 4) : 1.5;
      ctx.strokeStyle = '#242930';
      ctx.stroke();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // 17. 程序化天空反射环境贴图（配合 PMREMGenerator 让所有玻璃幕墙、金属门框、水面拥有真实天空云彩反射！）
  function createSkyEnvTexture(topHex, horizonHex, groundHex) {
    var c = makeCanvas(512, 256);
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, topHex || '#2772cc');
    g.addColorStop(0.42, horizonHex || '#c7e3ff');
    g.addColorStop(0.51, '#e8e2d5');
    g.addColorStop(0.62, groundHex || '#68765b');
    g.addColorStop(1.0, '#3a4236');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // 柔和云带 + 太阳高光点，让玻璃和金属表面有真实高光倒影
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(160, 72, 95, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(380, 86, 110, 18, 0, 0, Math.PI * 2); ctx.fill();
    var sunGrad = ctx.createRadialGradient(340, 52, 2, 340, 52, 42);
    sunGrad.addColorStop(0, 'rgba(255,252,235,1)');
    sunGrad.addColorStop(0.35, 'rgba(255,245,215,0.55)');
    sunGrad.addColorStop(1, 'rgba(255,245,215,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(290, 5, 100, 100);

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  global.FuyunTextures = {
    createRedBrickTextures: createRedBrickTextures,
    createSandstoneTextures: createSandstoneTextures,
    createMarbleTextures: createMarbleTextures,
    createLatticeGrilleTexture: createLatticeGrilleTexture,
    createArchGlassTexture: createArchGlassTexture,
    createSolarPanelTexture: createSolarPanelTexture,
    createPlazaTileTexture: createPlazaTileTexture,
    createCentralSquarePatternTexture: createCentralSquarePatternTexture,
    createGrassGridPaverTexture: createGrassGridPaverTexture,
    createAsphaltTexture: createAsphaltTexture,
    createGrassTexture: createGrassTexture,
    createYellowGridTexture: createYellowGridTexture,
    createStadiumTexture: createStadiumTexture,
    createBasketballCourtTexture: createBasketballCourtTexture,
    createSignTexture: createSignTexture,
    createClockDialTexture: createClockDialTexture,
    createSkyEnvTexture: createSkyEnvTexture
  };
})(window);
