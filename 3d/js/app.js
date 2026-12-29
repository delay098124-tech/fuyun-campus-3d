/**
 * 河北滏运中学（冀州滏运中学）高写实 3D 数字校园 v2
 * - PMREM 天空反射环境光贴图（让全校玻璃幕墙、拉丝钢构与水面真实映出蓝天白云）
 * - 高精 4K 软阴影 + 物理光照时段（清晨 / 晴日 / 黄昏 / 夜景）
 * - 严格对应 7 张实拍图角度的机位预设 + 自由飞行漫游 + 一键导出 GLB / OBJ
 */
(function (global) {
  'use strict';

  function initFuyunCampusApp() {
    var container = document.getElementById('canvas-container');
    var labelsLayer = document.getElementById('labels-layer');
    var loadingScreen = document.getElementById('loading-screen');
    var loadingBar = document.getElementById('loading-bar');
    var loadingStatus = document.getElementById('loading-status');

    // 1. 场景、相机与高动态范围渲染器
    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xcfe4f8, 0.00095);

    var camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.8, 1800);
    // 默认机位：正南高空航拍全景（1:1 匹配全校 500 亩真实总图航拍视角）
    camera.position.set(-12, 148, 345);

    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.physicallyCorrectLights = false;
    container.appendChild(renderer.domElement);

    // 2. PMREM 天空环境反射生成器（实时物理环境反射，彻底告别塑料感）
    var pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    var envCache = {};

    function createSkyEnvTexture(topHex, horizonHex, groundHex) {
      var c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      var ctx = c.getContext('2d');
      var g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, topHex || '#2772cc');
      g.addColorStop(0.42, horizonHex || '#c7e3ff');
      g.addColorStop(0.51, '#e8e2d5');
      g.addColorStop(0.62, groundHex || '#68765b');
      g.addColorStop(1.0, '#3a4236');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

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

    function setSkyEnvironment(key, topHexStr, horizonHexStr, groundHexStr) {
      // 优先使用真实 4K HDRI 转出的全景天空反射环境贴图（晴日/清晨用 sky_day_env，黄昏用 sky_sunset_env）
      if (key.indexOf('sunset') !== -1 && hdriEnvSunset) {
        scene.environment = hdriEnvSunset;
        return;
      }
      if (key.indexOf('night') === -1 && key.indexOf('rain') === -1 && key.indexOf('snow') === -1 && hdriEnvDay) {
        scene.environment = hdriEnvDay;
        return;
      }
      if (!envCache[key]) {
        var equirect = createSkyEnvTexture(topHexStr, horizonHexStr, groundHexStr);
        envCache[key] = pmremGenerator.fromEquirectangular(equirect).texture;
        equirect.dispose();
      }
      scene.environment = envCache[key];
    }

    // 2b. 加载真实 Poly Haven 4K HDRI 全景天空图（驱动实拍级云影玻璃反射、湖面反射与真实蓝天白云穹顶！）
    var texLoader = new THREE.TextureLoader();
    var maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
    var hdriSkyDayTex = null;
    var hdriSkySunsetTex = null;
    var hdriEnvDay = null;
    var hdriEnvSunset = null;
    var hdriSkyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    var hdriSkyMesh = new THREE.Mesh(new THREE.SphereGeometry(870, 48, 32), hdriSkyMat);
    hdriSkyMesh.rotation.y = Math.PI * 0.65; // 对齐 V11 Cycles 主视角云层构图
    hdriSkyMesh.visible = false;
    scene.add(hdriSkyMesh);

    texLoader.load('./textures/sky_day_env.jpg?v=15', function (t) {
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.encoding = THREE.sRGBEncoding;
      hdriSkyDayTex = t;
      hdriEnvDay = pmremGenerator.fromEquirectangular(t).texture;
      hdriSkyMat.map = t;
      hdriSkyMat.needsUpdate = true;
      if (currentTimeKey !== 'night' && currentWeatherKey === 'clear') {
        hdriSkyMesh.visible = true;
        if (cloudLayer && cloudLayer.group) cloudLayer.group.visible = false;
      }
      if (typeof applyEnvironmentState === 'function') applyEnvironmentState();
    });
    texLoader.load('./textures/sky_sunset_env.jpg?v=15', function (t) {
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.encoding = THREE.sRGBEncoding;
      hdriSkySunsetTex = t;
      hdriEnvSunset = pmremGenerator.fromEquirectangular(t).texture;
      if (currentTimeKey === 'sunset' && typeof applyEnvironmentState === 'function') applyEnvironmentState();
    });

    // 2c. 加载 5 套 Poly Haven 真实摄影扫描 1K PBR 贴图组（Diffuse + Normal + Roughness）
    function loadPbrTex(url, isColor) {
      var t = texLoader.load(url);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      t.encoding = isColor ? THREE.sRGBEncoding : THREE.LinearEncoding;
      return t;
    }
    var WEB_PBR_SETS = {
      brick: {
        map: loadPbrTex('./textures/brick_diffuse.jpg?v=15', true),
        normalMap: loadPbrTex('./textures/brick_normal.jpg?v=15', false),
        roughnessMap: loadPbrTex('./textures/brick_roughness.jpg?v=15', false)
      },
      concrete: {
        map: loadPbrTex('./textures/concrete_diffuse.jpg?v=15', true),
        normalMap: loadPbrTex('./textures/concrete_normal.jpg?v=15', false),
        roughnessMap: loadPbrTex('./textures/concrete_roughness.jpg?v=15', false)
      },
      asphalt: {
        map: loadPbrTex('./textures/asphalt_diffuse.jpg?v=15', true),
        normalMap: loadPbrTex('./textures/asphalt_normal.jpg?v=15', false),
        roughnessMap: loadPbrTex('./textures/asphalt_roughness.jpg?v=15', false)
      },
      grass: {
        map: loadPbrTex('./textures/grass_diffuse.jpg?v=15', true),
        normalMap: loadPbrTex('./textures/grass_normal.jpg?v=15', false),
        roughnessMap: loadPbrTex('./textures/grass_roughness.jpg?v=15', false)
      },
      bark: {
        map: loadPbrTex('./textures/bark_diffuse.jpg?v=15', true),
        normalMap: loadPbrTex('./textures/bark_normal.jpg?v=15', false),
        roughnessMap: loadPbrTex('./textures/bark_roughness.jpg?v=15', false)
      }
    };

    var PBR_MAT_BINDINGS = {
      Mat_TerracottaBrick:     { set: 'brick',    scale: 0.38, tint: 0xc98f7c, rough: 0.88, norm: 1.05 },
      Mat_TerracottaBrickDark: { set: 'brick',    scale: 0.38, tint: 0x9c6d60, rough: 0.90, norm: 1.08 },
      Mat_RedClayTile:         { set: 'brick',    scale: 0.72, tint: 0xd08468, rough: 0.82, norm: 0.92 },
      Mat_Sandstone:           { set: 'concrete', scale: 0.24, tint: 0xd4c3aa, rough: 0.74, norm: 0.62 },
      Mat_ConcreteLight:       { set: 'concrete', scale: 0.25, tint: 0xdfd9cd, rough: 0.78, norm: 0.52 },
      Mat_ConcreteGrey:        { set: 'concrete', scale: 0.28, tint: 0x8e908e, rough: 0.84, norm: 0.60 },
      Mat_WhiteGranite:        { set: 'concrete', scale: 0.34, tint: 0xdfdfd9, rough: 0.48, norm: 0.42 },
      Mat_LatticeStone:        { set: 'concrete', scale: 0.40, tint: 0xd0c4b2, rough: 0.76, norm: 0.58 },
      Mat_PlazaGranite:        { set: 'concrete', scale: 0.22, tint: 0xd6d1c8, rough: 0.76, norm: 0.46 },
      Mat_PlazaOchre:          { set: 'concrete', scale: 0.22, tint: 0xd4b690, rough: 0.74, norm: 0.48 },
      Mat_SidewalkTile:        { set: 'concrete', scale: 0.26, tint: 0xdcd9d2, rough: 0.78, norm: 0.42 },
      Mat_Asphalt:             { set: 'asphalt',  scale: 0.20, tint: 0x72787e, rough: 0.86, norm: 0.96 },
      Mat_CampusGrass:         { set: 'grass',    scale: 0.14, tint: 0x89b568, rough: 0.94, norm: 0.80 },
      Mat_TreeBark:            { set: 'bark',     scale: 0.75, tint: 0xbca896, rough: 0.92, norm: 1.00 },
      Mat_WhitewashedBark:     { set: 'bark',     scale: 0.75, tint: 0xe6e4de, rough: 0.88, norm: 0.55 }
    };

    function assignWorldBoxUVs(geometry, matrixWorld, uvScale, isCylindricalBark) {
      if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
      var cacheKey = uvScale + (isCylindricalBark ? '_cyl' : '_box');
      if (geometry.userData.__fuyunBoxUvScale === cacheKey) return;
      geometry.userData.__fuyunBoxUvScale = cacheKey;

      var pos = geometry.attributes.position;
      var count = pos.count;
      var uvArr = new Float32Array(count * 2);

      if (isCylindricalBark) {
        // 树干/树枝曲面采用局部坐标镜像柱面 UV，360° 全周无缝贴合真实树皮纹理，彻底消除拉伸棕条！
        var lv = new THREE.Vector3();
        for (var j = 0; j < count; j++) {
          lv.fromBufferAttribute(pos, j);
          var uAng = (Math.abs(Math.atan2(lv.z, lv.x)) / Math.PI) * 2.0;
          uvArr[j * 2]     = uAng;
          uvArr[j * 2 + 1] = lv.y * uvScale;
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        return;
      }

      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      var norm = geometry.attributes.normal;
      var v = new THREE.Vector3();
      var n = new THREE.Vector3();
      var nMat = new THREE.Matrix3().getNormalMatrix(matrixWorld);

      for (var i = 0; i < count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(matrixWorld);
        n.fromBufferAttribute(norm, i).applyMatrix3(nMat).normalize();
        var ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        if (ay >= ax && ay >= az) {
          uvArr[i * 2]     = v.x * uvScale;
          uvArr[i * 2 + 1] = v.z * uvScale;
        } else if (ax >= ay && ax >= az) {
          uvArr[i * 2]     = v.z * uvScale;
          uvArr[i * 2 + 1] = v.y * uvScale;
        } else {
          uvArr[i * 2]     = v.x * uvScale;
          uvArr[i * 2 + 1] = v.y * uvScale;
        }
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    }

    // 3. 大气物理散射天空穹顶（含太阳光盘、地平线暖辉与柔和天顶渐变）+ 缓慢飘动的高空白云层
    var skyUniforms = {
      topColor: { value: new THREE.Color(0x1866cf) },
      bottomColor: { value: new THREE.Color(0xd8ecff) },
      sunDir: { value: new THREE.Vector3(135, 165, 125).normalize() },
      sunGlowColor: { value: new THREE.Color(0xfff4d8) },
      sunGlowStrength: { value: 0.55 },
      offset: { value: 26 },
      exponent: { value: 0.56 }
    };
    var skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: [
        'varying vec3 vWorldPosition;',
        'void main() {',
        '  vec4 worldPosition = modelMatrix * vec4(position, 1.0);',
        '  vWorldPosition = worldPosition.xyz;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 bottomColor;',
        'uniform vec3 sunDir;',
        'uniform vec3 sunGlowColor;',
        'uniform float sunGlowStrength;',
        'uniform float offset;',
        'uniform float exponent;',
        'varying vec3 vWorldPosition;',
        'void main() {',
        '  vec3 dir = normalize(vWorldPosition);',
        '  float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;',
        '  vec3 col = mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0));',
        '  float sunDot = max(dot(dir, normalize(sunDir)), 0.0);',
        '  float halo = pow(sunDot, 10.0) * 0.36 + pow(sunDot, 160.0) * 0.95;',
        '  col += sunGlowColor * halo * sunGlowStrength;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      depthWrite: false
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(880, 36, 24), skyMat));

    function createDriftingClouds() {
      var c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      var ctx = c.getContext('2d');
      var puffs = [
        [75, 74, 46], [118, 60, 56], [164, 68, 48],
        [135, 78, 44], [96, 80, 38], [186, 78, 34]
      ];
      for (var i = 0; i < puffs.length; i++) {
        var px = puffs[i][0], py = puffs[i][1], pr = puffs[i][2];
        var g = ctx.createRadialGradient(px, py, pr * 0.12, px, py, pr);
        g.addColorStop(0.0, 'rgba(255,255,255,0.68)');
        g.addColorStop(0.55, 'rgba(248,252,255,0.34)');
        g.addColorStop(1.0, 'rgba(240,248,255,0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;

      var group = new THREE.Group();
      group.name = 'Drifting_Clouds';
      var cloudMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      var clouds = [];
      var seed = 4219;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }
      for (var k = 0; k < 26; k++) {
        var w = 90 + rand() * 140;
        var h = w * (0.42 + rand() * 0.16);
        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloudMat);
        mesh.rotation.x = Math.PI / 2;
        mesh.rotation.z = (rand() - 0.5) * 0.6;
        var cx = (rand() - 0.5) * 1150;
        var cy = 148 + rand() * 68;
        var cz = (rand() - 0.5) * 1050;
        mesh.position.set(cx, cy, cz);
        group.add(mesh);
        clouds.push({ mesh: mesh, speed: 1.4 + rand() * 2.2 });
      }
      scene.add(group);
      return {
        group: group,
        mat: cloudMat,
        update: function (dt) {
          for (var j = 0; j < clouds.length; j++) {
            clouds[j].mesh.position.x += clouds[j].speed * dt;
            if (clouds[j].mesh.position.x > 620) clouds[j].mesh.position.x = -620;
          }
        }
      };
    }
    var cloudLayer = createDriftingClouds();

    // 4. 三点自然建筑光影系统（降低半球光避免与 HDRI 环境光叠加过曝，还原 V11 Cycles 深沉通透阴影！）
    var hemiLight = new THREE.HemisphereLight(0xcfe4fa, 0x4b5340, 0.26);
    hemiLight.position.set(0, 220, 0);
    scene.add(hemiLight);

    var sunLight = new THREE.DirectionalLight(0xfff4e0, 1.48);
    sunLight.position.set(135, 165, 125);
    sunLight.castShadow = true;
    var maxTex = renderer.capabilities.maxTextureSize || 2048;
    var shadowRes = Math.min(4096, maxTex);
    sunLight.shadow.mapSize.width = shadowRes;
    sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 620;
    var shadowExtent = 215;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.00028;
    sunLight.shadow.normalBias = 0.038;
    scene.add(sunLight);

    var fillLight = new THREE.DirectionalLight(0x9bc4ee, 0.34);
    fillLight.position.set(-150, 90, -120);
    scene.add(fillLight);

    // 5. 声明 Blender 5.3 模型元数据、四季积雪/雨湿世界空间着色器与真实 3D 物理碰撞缓存
    var campus = null;
    var blenderGlassMats = [];
    var blenderLampMats = [];
    var foliageCardMats = []; // { mat, kind: 'deciduous'|'willow'|'boxwood'|'rose_foliage'|'rose_bloom' }
    var wetSurfaceMats = [];  // { mat, baseRough, baseEnv } 下雨时路面/广场自动变湿润反光
    var collidableEntries = []; // { mesh, box } 用于 60fps 真实阶梯/看台登高与防穿模墙体碰撞
    var enhancedMatSet = {};

    // 全局实时四季/天气共享 Shader Uniforms（所有建筑屋顶、广场、草坪、操场秒速同步积雪/秋色/雨湿！）
    var envShaderUniforms = {
      uSnowCover: { value: 0.0 },
      uWetness: { value: 0.0 },
      uGrassTint: { value: new THREE.Color(1.0, 1.0, 1.0) },
      uFarmTint: { value: new THREE.Color(1.0, 1.0, 1.0) }
    };

    function applyWorldSpaceDetailShader(mat) {
      if (!mat || !mat.name || enhancedMatSet[mat.uuid]) return;
      var name = mat.name;
      if (name.indexOf('Water') !== -1 || name.indexOf('Glass') !== -1 || name === 'Mat_FloodlightGlow' || name === 'Mat_LEDScreen') {
        return;
      }

      var snippet = '';
      var canAccumulateSnow = true;

      if (name === 'Mat_TurfGreen') {
        snippet = [
          'float stripe = step(0.0, sin(vFuyunWorldPos.z * 0.5236));',
          'float grain = fract(sin(dot(floor(vFuyunWorldPos.xz * 7.5), vec2(12.9898, 78.233))) * 43758.5453);',
          'diffuseColor.rgb *= uGrassTint * mix(0.84, 1.14, stripe) * (0.93 + 0.14 * grain);'
        ].join('\n');
      } else if (name === 'Mat_TrackRed') {
        snippet = [
          'float g1 = fract(sin(dot(floor(vFuyunWorldPos.xz * 14.0), vec2(12.9898, 78.233))) * 43758.5453);',
          'float g2 = sin(vFuyunWorldPos.x * 0.22) * sin(vFuyunWorldPos.z * 0.22);',
          'diffuseColor.rgb *= (0.91 + 0.16 * g1) * (0.97 + 0.04 * g2);'
        ].join('\n');
      } else if (name === 'Mat_TerracottaBrick' || name === 'Mat_TerracottaBrickDark') {
        // 已挂载真实 1K Poly Haven 红砖 PBR 贴图，仅叠加轻微宏观窑变色斑增强大面积建筑真实感
        snippet = [
          'float mTone = sin(vFuyunWorldPos.x * 0.08) * cos(vFuyunWorldPos.z * 0.08);',
          'diffuseColor.rgb *= (0.94 + 0.08 * mTone);'
        ].join('\n');
      } else if (name === 'Mat_PlazaGranite' || name === 'Mat_PlazaOchre' || name === 'Mat_SidewalkTile') {
        // 真实混凝土 PBR 之上叠加优雅石材分缝线（避免素面一片平）
        snippet = [
          'vec2 tileUv = fract(vFuyunWorldPos.xz * 0.65);',
          'float seam = smoothstep(0.0, 0.025, tileUv.x) * smoothstep(0.0, 0.025, tileUv.y);',
          'diffuseColor.rgb *= mix(0.84, 1.0, seam);'
        ].join('\n');
      } else if (name === 'Mat_CampusGrass') {
        snippet = [
          'float w1 = sin(vFuyunWorldPos.x * 0.075) * cos(vFuyunWorldPos.z * 0.075);',
          'diffuseColor.rgb *= uGrassTint * (0.92 + 0.12 * w1);'
        ].join('\n');
      } else if (name === 'Mat_Farmland') {
        snippet = [
          'vec2 fCell = floor(vFuyunWorldPos.xz * 0.015);',
          'vec2 fUv = fract(vFuyunWorldPos.xz * 0.015);',
          'float fTone = fract(sin(dot(fCell, vec2(12.9898, 78.233))) * 43758.5453);',
          'float ridge = smoothstep(0.0, 0.03, fUv.x) * smoothstep(0.0, 0.03, fUv.y);',
          'vec3 cA = vec3(0.20, 0.27, 0.12) * uFarmTint;',
          'vec3 cB = vec3(0.36, 0.31, 0.19) * uFarmTint;',
          'diffuseColor.rgb = mix(cA, cB, fTone) * mix(0.72, 1.0, ridge);'
        ].join('\n');
      } else if (name === 'Mat_Sandstone' || name === 'Mat_ConcreteLight') {
        snippet = [
          'float sy = fract(vFuyunWorldPos.y * 0.68);',
          'float sx = fract((vFuyunWorldPos.x + vFuyunWorldPos.z) * 0.42);',
          'float j = smoothstep(0.0, 0.02, sy) * smoothstep(0.0, 0.018, sx);',
          'diffuseColor.rgb *= mix(0.90, 1.0, j);'
        ].join('\n');
      } else if (name === 'Mat_RedSign' || name === 'Mat_GoldSign' || name === 'Mat_ClockFace' || name === 'Mat_RedFlag') {
        canAccumulateSnow = false;
      }

      // 叠加雨天润湿变深 + 冬季/下雪天朝上屋顶与地面自然风吹积雪 + 微晶雪面光泽！
      var weatherSnippet = [
        'diffuseColor.rgb *= (1.0 - uWetness * 0.24);',
        canAccumulateSnow ? [
          'float upMask = smoothstep(0.38, 0.80, vFuyunWorldNormal.y);',
          'float drift1 = 0.5 + 0.5 * sin(vFuyunWorldPos.x * 0.08 + sin(vFuyunWorldPos.z * 0.09) * 1.6);',
          'float drift2 = 0.5 + 0.5 * cos(vFuyunWorldPos.z * 0.17 - vFuyunWorldPos.x * 0.11);',
          'float snowNoise = drift1 * 0.65 + drift2 * 0.35;',
          'float snowAmt = clamp(upMask * (uSnowCover * 1.28 - (1.0 - snowNoise) * 0.26), 0.0, 0.96);',
          'float glint = step(0.965, fract(sin(dot(floor(vFuyunWorldPos.xz * 6.0), vec2(12.9898, 78.233))) * 43758.5453));',
          'vec3 snowCol = mix(vec3(0.86, 0.90, 0.96), vec3(0.98, 0.99, 1.0), drift1) + vec3(0.14) * glint;',
          'diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, snowAmt);'
        ].join('\n') : ''
      ].join('\n');

      enhancedMatSet[mat.uuid] = true;
      mat.onBeforeCompile = function (shader) {
        shader.uniforms.uSnowCover = envShaderUniforms.uSnowCover;
        shader.uniforms.uWetness = envShaderUniforms.uWetness;
        shader.uniforms.uGrassTint = envShaderUniforms.uGrassTint;
        shader.uniforms.uFarmTint = envShaderUniforms.uFarmTint;
        shader.vertexShader = 'varying vec3 vFuyunWorldPos;\nvarying vec3 vFuyunWorldNormal;\n' + shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvFuyunWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFuyunWorldNormal = normalize(mat3(modelMatrix) * objectNormal);'
        );
        shader.fragmentShader = 'uniform float uSnowCover;\nuniform float uWetness;\nuniform vec3 uGrassTint;\nuniform vec3 uFarmTint;\nvarying vec3 vFuyunWorldPos;\nvarying vec3 vFuyunWorldNormal;\n' + shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n' + snippet + '\n' + weatherSnippet
        );
      };
      mat.customProgramCacheKey = function () { return 'fuyun_season_' + name; };
      mat.needsUpdate = true;
    }

    function buildBlenderMetaList() {
      return [
        {
          id: 'gate', name: '正南主校门（冀州滏运中学）', category: '校园门户',
          desc: 'Blender 5.3 精建：米黄干挂石材凯旋门楼、3D 立体红色“冀州滏运中学”楷体题字、双侧七柱弧形柱廊翼墙与门前球形防撞石墩。',
          specs: [{ label: '建筑跨度', value: '约 70 米' }, { label: '门楼总高', value: '13.2 米' }, { label: '材质', value: '干挂石材 + 铁艺' }, { label: '模型来源', value: 'Blender 5.3' }],
          labelPos: new THREE.Vector3(0, 16, 113), focusPos: new THREE.Vector3(0, 14, 158), focusTarget: new THREE.Vector3(0, 6.5, 111)
        },
        {
          id: 'bridge', name: '中心半月池与汉白玉拱桥', category: '园林水景',
          desc: '正南主校门北侧中轴线上的半月倒影景观池与雕花汉白玉单孔石拱桥，全周配莲花望柱与石雕栏板，小人漫步可直接登桥通行！',
          specs: [{ label: '拱桥位置', value: '主校门内正中半月池' }, { label: '拱桥跨度', value: '16.4 米单孔石拱桥' }, { label: '周边绿化', value: '真分枝乔木与垂柳' }, { label: '模型来源', value: 'Blender 5.3 V10' }],
          labelPos: new THREE.Vector3(0, 5.8, 77.5), focusPos: new THREE.Vector3(15.5, 2.6, 80.5), focusTarget: new THREE.Vector3(-14.0, 5.0, 73.0)
        },
        {
          id: 'landmark', name: '校园标志性建筑 · 三重门喷泉雕塑', category: '校园核心地标',
          desc: '暖赭石拼花中心广场之上，三座高低交织的拉丝钢构“门”形框架矗立于黑花岗岩镜面喷泉池，配 3D 金字“博学 勤奋 求真”与孔子像。',
          specs: [{ label: '最高框架', value: '12.6 米' }, { label: '镜面水池', value: '19.6 米 × 19.6 米' }, { label: '中轴绿荫', value: '双排真分枝乔木' }, { label: '模型来源', value: 'Blender 5.3' }],
          labelPos: new THREE.Vector3(0, 15.5, 10), focusPos: new THREE.Vector3(14.5, 4.5, 30), focusTarget: new THREE.Vector3(-2.2, 8.2, -18)
        },
        {
          id: 'lake', name: '红砖钟楼、博观楼、报告厅与人工湖', category: '校园山水地标',
          desc: '39 米红砖钟楼（7 层深凹竖窗）矗立亲水半岛，北侧 190 米生态人工湖环抱博观楼（6×8 红砖镂空山墙 + 玻璃采光中庭）、报告厅与致远楼，配湖心喷泉、刷白红环垂柳与紫藤长廊。',
          specs: [{ label: '人工湖规模', value: '约 190 米 × 48 米' }, { label: '临湖建筑', value: '博观楼 · 报告厅 · 致远楼' }, { label: '湖畔景观', value: '红环垂柳 · 紫藤读书长廊' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(3.2, 43, -66), focusPos: new THREE.Vector3(36, 5.2, -142), focusTarget: new THREE.Vector3(-12, 14.5, -82)
        },
        {
          id: 'boguan', name: '知新楼与知行楼（西侧教学楼群）', category: '核心教学区',
          desc: '西侧双 C 交错合院红砖教学群（南侧知新楼、北侧知行楼），真 3D 凹窗与屋顶光伏板，配 L 形红砖庭院、蓝玻璃幕墙与六索斜拉玻璃雨棚。',
          specs: [{ label: '核心楼名', value: '知新楼 · 知行楼' }, { label: '入口特色', value: '斜拉玻璃雨棚 + 蓝玻璃幕墙' }, { label: '屋顶节能', value: '光伏太阳能阵列' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(-76, 21.5, 66), focusPos: new THREE.Vector3(-76, 5.8, 96.5), focusTarget: new THREE.Vector3(-78.2, 8.2, 73.2)
        },
        {
          id: 'zhixin', name: '博学楼与善思楼（东侧教学楼群）', category: '核心教学区',
          desc: '东侧对称双 C 合院红砖教学楼群（南侧博学楼、北侧善思楼），紧邻汉白玉拱桥，配 2 层米白镂空花窗附楼与底层白石柱廊。',
          specs: [{ label: '核心楼名', value: '博学楼 · 善思楼' }, { label: '立面亮点', value: '3D 镂空花窗 + 白柱廊' }, { label: '建筑层数', value: '4 层红砖' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(76, 21.5, 66), focusPos: new THREE.Vector3(58, 10, 100), focusTarget: new THREE.Vector3(64, 8.2, 72)
        },
        {
          id: 'cafeteria', name: '思俭餐厅（西北区） & 思源餐厅（东北区）', category: '生活配套',
          desc: '西操场正北为三层红砖“思俭餐厅”（9 根外凸红砖扶壁柱、3D 镂空方窗、刷白三角架幼树与白色送餐小车）；东操场正北为现代白框围合“思源餐厅”。',
          specs: [{ label: '西区餐厅', value: '思俭餐厅（红砖扶壁柱）' }, { label: '东区餐厅', value: '思源餐厅（白框现代庭院）' }, { label: '实景细节', value: '刷白幼树 · 白色小车' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(-168, 18.5, -94), focusPos: new THREE.Vector3(-129, 4.5, -52), focusTarget: new THREE.Vector3(-166, 6.8, -92)
        },
        {
          id: 'gym', name: '阳光体育馆 & 青年公寓（西南区）', category: '文体场馆',
          desc: '位于西操场正西、面向观湖街：巨型深灰悬挑屋顶配银白浅拱采光屋面、8 根纤细白柱蓝玻璃幕墙、18 级大台阶、3D 金字与广场 3D 透水植草砖，西侧紧邻青年公寓。',
          specs: [{ label: '真实位置', value: '西操场正西（西南区）' }, { label: '屋面特色', value: '银白拱壳 + 5 道采光带' }, { label: '相邻建筑', value: '青年公寓 · 室外篮球场' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(-258, 25.5, 62), focusPos: new THREE.Vector3(-258, 5.0, 116.5), focusTarget: new THREE.Vector3(-258, 8.8, 64)
        },
        {
          id: 'flowers', name: '校园花道（南沿街百米蔷薇花墙）', category: '网红打卡景点',
          desc: '严格按实景位置布设在正南主校门西侧沿观湖街围墙（X=-236..-52）：红瓦白矮墙、外弯弧顶铁艺花栅、重瓣盛开蔷薇花瀑、散落花瓣、3D 嫩草丛、圆球冬青与白路灯。',
          specs: [{ label: '真实位置', value: '主校门西侧观湖街沿街围墙' }, { label: '花廊长度', value: '约 184 米' }, { label: '植物精度', value: '重瓣蔷薇花簇 + 散落花瓣' }, { label: '模型来源', value: 'Blender 5.3 V9' }],
          labelPos: new THREE.Vector3(-140, 6.5, 114), focusPos: new THREE.Vector3(-82.0, 2.2, 118.2), focusTarget: new THREE.Vector3(-168.0, 3.2, 112.5)
        },
        {
          id: 'stadium', name: '东西双 400m 标准操场 & 三色看台', category: '室外运动区',
          desc: '全校对称布局西操场（紧邻阳光体育馆）与东操场（配红/黄/绿三色阶梯看台、巨型黑色 LED 大屏、悬挑钢棚与 3 根升旗杆），东北侧为白框思源餐厅。',
          specs: [{ label: '操场配置', value: '西操场 + 东操场（双400m）' }, { label: '看台色彩', value: '红/黄/绿三色阶梯 + LED屏' }, { label: '东北配套', value: '白框现代思源餐厅' }, { label: '模型来源', value: 'Blender 5.3 V6' }],
          labelPos: new THREE.Vector3(168, 14, 22), focusPos: new THREE.Vector3(192, 5.5, 22), focusTarget: new THREE.Vector3(125, 6.2, 22)
        }
      ];
    }

    function finishStartupWithCampus(campusObj) {
      campus = campusObj;
      labelsLayer.innerHTML = '';
      labelElements.length = 0;
      campus.buildingsMeta.forEach(function (meta) {
        var el = document.createElement('div');
        el.className = 'campus-label';
        el.textContent = meta.name.split('（')[0].split('·')[0].trim();
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          selectBuilding(meta);
          flyTo(meta.focusPos, meta.focusTarget, 1150);
        });
        labelsLayer.appendChild(el);
        labelElements.push({ el: el, meta: meta });
      });

      applyTimePreset('noon');
      if (loadingBar) loadingBar.style.width = '100%';
      if (loadingStatus) loadingStatus.textContent = 'Blender 5.3 高写实 3D 校园加载完成！';
      setTimeout(function () {
        if (loadingScreen) loadingScreen.classList.add('fade-out');
      }, 280);
    }

    function startLoadingCampusModel() {
      if (typeof THREE.GLTFLoader !== 'function') {
        if (loadingStatus) loadingStatus.textContent = '⚠️ GLTFLoader 加载失败，请刷新页面重试。';
        return;
      }
      if (loadingStatus) loadingStatus.textContent = '正在加载最终版 Blender 5.3 高写实 3D 校园模型...';
      var gltfLoader = new THREE.GLTFLoader();
      if (typeof THREE.DRACOLoader === 'function') {
        var dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath(window.__FUYUN_DRACO_PATH__ || './vendor/three/draco/');
        gltfLoader.setDRACOLoader(dracoLoader);
      }
      function onCampusGltfLoaded(gltf) {
            var bRoot = gltf.scene;
            bRoot.name = 'Hebei_Fuyun_Blender_Model';
            bRoot.updateMatrixWorld(true);
            var clickables = [];
            bRoot.traverse(function (obj) {
              if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                var m = obj.material;
                if (m && m.name) {
                  if (m.name === 'Mat_WaterSpray') {
                    // 隐藏静态凝固水珠，交由下方实时物理动态喷泉粒子系统驱动
                    obj.visible = false;
                    obj.castShadow = false;
                    return;
                  }
                  if (m.name.indexOf('Card_') !== -1) {
                    m.side = THREE.DoubleSide;
                    m.alphaTest = 0.28;
                    m.transparent = false;
                    m.depthWrite = true;
                    m.needsUpdate = true;
                    if (!m.userData.__fuyunTrackedFoliage) {
                      m.userData.__fuyunTrackedFoliage = true;
                      var fKind = 'deciduous';
                      if (m.name.indexOf('Willow') !== -1) fKind = 'willow';
                      else if (m.name.indexOf('Boxwood') !== -1) fKind = 'boxwood';
                      else if (m.name.indexOf('RoseFoliage') !== -1) fKind = 'rose_foliage';
                      else if (m.name.indexOf('Rose') !== -1) fKind = 'rose_bloom';
                      foliageCardMats.push({ mat: m, kind: fKind });
                    }
                  } else {
                    // 为建筑/石材/地面/沥青/草坪/树皮挂载真实 Poly Haven 1K PBR 贴图与世界空间 Box UV！
                    var pbrBind = PBR_MAT_BINDINGS[m.name];
                    if (pbrBind && obj.geometry) {
                      assignWorldBoxUVs(obj.geometry, obj.matrixWorld, pbrBind.scale, pbrBind.set === 'bark');
                      if (!m.userData.__fuyunPbrApplied) {
                        m.userData.__fuyunPbrApplied = true;
                        var pSet = WEB_PBR_SETS[pbrBind.set];
                        if (pSet) {
                          m.map = pSet.map;
                          m.normalMap = pSet.normalMap;
                          m.normalScale = new THREE.Vector2(pbrBind.norm, pbrBind.norm);
                          m.roughnessMap = pSet.roughnessMap;
                          m.color.setHex(pbrBind.tint);
                          m.roughness = pbrBind.rough;
                          m.metalness = 0.02;
                          m.needsUpdate = true;
                        }
                      }
                    }
                    applyWorldSpaceDetailShader(m);
                    if (
                      (m.name === 'Mat_Asphalt' || m.name === 'Mat_PlazaGranite' || m.name === 'Mat_PlazaOchre' ||
                       m.name === 'Mat_SidewalkTile' || m.name === 'Mat_TrackRed' || m.name === 'Mat_WhiteGranite') &&
                      !m.userData.__fuyunTrackedWet
                    ) {
                      m.userData.__fuyunTrackedWet = true;
                      wetSurfaceMats.push({ mat: m, baseRough: m.roughness, baseEnv: m.envMapIntensity || 1.0 });
                    }
                  }
                  if (m.name.indexOf('Leaf') !== -1 || m.name.indexOf('Rose') !== -1 || m.name.indexOf('Flag') !== -1) {
                    m.side = THREE.DoubleSide;
                  }
                  if (m.name === 'Mat_ArchGlassBlue') {
                    // 匹配 V11 Cycles 深邃 Low-E 镀膜玻璃幕墙：锐利映出真实 Kloofendal 4K 白云与操场，告别平蓝塑料感！
                    m.color.setHex(0x1b344f);
                    m.metalness = 0.86;
                    m.roughness = 0.03;
                    m.envMapIntensity = 2.25;
                    m.emissive = new THREE.Color(0xffd280);
                    m.emissiveIntensity = 0.0;
                    blenderGlassMats.push(m);
                  } else if (m.name.indexOf('Glass') !== -1) {
                    m.color.setHex(0x101c28);
                    m.metalness = 0.45;
                    m.envMapIntensity = 1.85;
                    m.roughness = 0.08;
                    m.emissive = new THREE.Color(0xffd280);
                    m.emissiveIntensity = 0.0;
                    blenderGlassMats.push(m);
                  }
                  if (m.name === 'Mat_SculptureSteel' || m.name === 'Mat_GoldSign' || m.name === 'Mat_SilverMetal') {
                    m.envMapIntensity = 2.15;
                  }
                  if (m.name.indexOf('Water') !== -1) {
                    var oname = obj.name || '';
                    if (
                      typeof THREE.Water === 'function' &&
                      (oname.indexOf('ClockTower_ArtificialLake_Water') !== -1 ||
                       oname.indexOf('HalfMoonPond_Water') !== -1 ||
                       oname.indexOf('CentralFountain_water_pool') !== -1)
                    ) {
                      // 隐藏静态扁平水面，交由下方真实实时镜面反射 + 动态波浪 THREE.Water 接管！
                      obj.visible = false;
                      obj.castShadow = false;
                      return;
                    }
                    m.envMapIntensity = 2.0;
                    m.roughness = 0.08;
                    m.metalness = 0.25;
                    obj.castShadow = false;
                  }
                  if (m.name === 'Mat_CampusGrass' || m.name === 'Mat_Asphalt' || m.name === 'Mat_PlazaGranite') {
                    obj.castShadow = false;
                  }
                }
                var nm = obj.name || '';
                if (nm.indexOf('MainGate') === 0) obj.userData.buildingId = 'gate';
                else if (nm.indexOf('BridgePond') === 0) obj.userData.buildingId = 'bridge';
                else if (nm.indexOf('CentralFountain') === 0) obj.userData.buildingId = 'landmark';
                else if (nm.indexOf('ClockTower') === 0) obj.userData.buildingId = 'lake';
                else if (nm.indexOf('Boguan') === 0) obj.userData.buildingId = 'boguan';
                else if (nm.indexOf('Zhixin') === 0) obj.userData.buildingId = 'zhixin';
                else if (nm.indexOf('Cafeteria') === 0) obj.userData.buildingId = 'cafeteria';
                else if (nm.indexOf('SunshineGym') === 0) obj.userData.buildingId = 'gym';
                else if (nm.indexOf('FlowerWall') === 0) obj.userData.buildingId = 'flowers';
                else if (nm.indexOf('DormsAndStadium') === 0) obj.userData.buildingId = 'stadium';
                if (obj.userData.buildingId) clickables.push(obj);
              }
            });
            scene.add(bRoot);
            bRoot.updateMatrixWorld(true);
            collidableEntries.length = 0;
            bRoot.traverse(function (obj) {
              if (!obj.isMesh || !obj.visible) return;
              var nm = obj.name || '';
              var mn = (obj.material && obj.material.name) ? obj.material.name : '';
              if (
                mn.indexOf('Card_') !== -1 ||
                mn === 'Mat_WaterSpray' ||
                mn === 'Mat_ReedGreen' ||
                mn === 'Mat_RedFlag' ||
                mn === 'Mat_FloodlightGlow' ||
                mn === 'Mat_WaterArtificialLake' ||
                mn === 'Mat_WaterPondGreen' ||
                mn === 'Mat_WaterFountainPool' ||
                nm.indexOf('Tree_') === 0 ||
                nm.indexOf('StreetTree') === 0 ||
                nm.indexOf('AvenueTree') === 0 ||
                nm.indexOf('LakeTree') === 0 ||
                nm.indexOf('FlowerWall_Segment') === 0 ||
                nm.indexOf('FlowerWall_Boxwood') === 0 ||
                nm.indexOf('Sign_') === 0 ||
                nm.indexOf('HengshuiLake') === 0 ||
                nm.indexOf('ArchVizDetails') === 0
              ) {
                return;
              }
              if (obj.geometry) {
                if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
                var wb = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
                collidableEntries.push({ mesh: obj, box: wb });
              }
            });
            var realisticWaters = createRealisticWaterBodies();
            var animatedFountains = createAnimatedFountains();
            var weatherSystem = createWeatherSystem();
            finishStartupWithCampus({
              root: bRoot,
              buildingsMeta: buildBlenderMetaList(),
              clickableMeshes: clickables,
              animatables: {
                glassMat: { emissiveIntensity: 0 },
                glassDarkMat: { emissiveIntensity: 0 },
                lampBulbMat: { emissiveIntensity: 0.15 },
                streetLightPoints: [],
                waters: realisticWaters,
                fountains: animatedFountains,
                weather: weatherSystem
              },
              update: function (elapsed, dt) {
                if (realisticWaters) realisticWaters.update(elapsed, dt);
                if (animatedFountains) animatedFountains.update(elapsed, dt);
                if (weatherSystem) weatherSystem.update(elapsed, dt);
              }
            });
          }
      function onCampusGltfError(err) {
        console.error('Blender GLB load failed:', err);
        if (loadingStatus) loadingStatus.textContent = '⚠️ 3D 模型加载失败，请通过在线网址或本地服务打开后刷新重试。';
      }
      var glbPartCount = 19;
      var glbBase = 'models/fuyun_campus_blender.glb.part';
      var glbDone = 0;
      var glbBuffers = new Array(glbPartCount);
      var glbNext = 0;
      var glbFailed = false;
      function pad2(n) { return n < 10 ? '0' + n : '' + n; }
      function loadNextGlbPart() {
        if (glbFailed) return;
        if (glbNext >= glbPartCount) {
          if (glbDone === glbPartCount) {
            var totalLen = 0;
            for (var k = 0; k < glbPartCount; k++) totalLen += glbBuffers[k].byteLength;
            var merged = new Uint8Array(totalLen);
            var offset = 0;
            for (var mIdx = 0; mIdx < glbPartCount; mIdx++) {
              merged.set(new Uint8Array(glbBuffers[mIdx]), offset);
              offset += glbBuffers[mIdx].byteLength;
            }
            glbBuffers = null;
            if (loadingStatus) loadingStatus.textContent = '正在解析 V12 3D 校园几何与材质...';
            gltfLoader.parse(merged.buffer, 'models/', onCampusGltfLoaded, onCampusGltfError);
          }
          return;
        }
        var idx = glbNext++;
        fetch(glbBase + pad2(idx) + '?v=18')
          .then(function (resp) {
            if (!resp.ok) throw new Error('HTTP ' + resp.status + ' on part ' + idx);
            return resp.arrayBuffer();
          })
          .then(function (buf) {
            glbBuffers[idx] = buf;
            glbDone++;
            if (loadingBar) {
              loadingBar.style.width = Math.min(96, 60 + Math.round((glbDone / glbPartCount) * 36)) + '%';
            }
            if (loadingStatus) {
              loadingStatus.textContent = '正在加载 V12 高写实 3D 校园模型 (' + glbDone + '/' + glbPartCount + ')...';
            }
            loadNextGlbPart();
          })
          .catch(function (err) {
            if (!glbFailed) {
              glbFailed = true;
              onCampusGltfError(err);
            }
          });
      }
      for (var w = 0; w < 4; w++) loadNextGlbPart();
    }

    // 5a. 电影级实时镜面反射 + 动态多层风纹波浪真水系统（Three.js THREE.Water 平面实时光追倒影 + 无缝程序化水波法线贴图！）
    function createSeamlessWaterNormalMap() {
      var size = 512;
      var canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');
      var img = ctx.createImageData(size, size);
      var data = img.data;

      // 多组严格 2π 整数周期波叠加（零接缝无缝平铺，兼顾大微风涌浪与细腻高频碎波）
      var waves = [
        { kx: 2,  ky: 3,  amp: 0.34, ph: 0.4 },
        { kx: -3, ky: 2,  amp: 0.30, ph: 1.7 },
        { kx: 5,  ky: 4,  amp: 0.22, ph: 2.8 },
        { kx: -4, ky: 6,  amp: 0.19, ph: 0.9 },
        { kx: 8,  ky: -5, amp: 0.14, ph: 4.1 },
        { kx: 7,  ky: 9,  amp: 0.11, ph: 5.2 },
        { kx: -11, ky: 8, amp: 0.08, ph: 1.2 },
        { kx: 14, ky: 11, amp: 0.06, ph: 3.6 },
        { kx: -16, ky: -13, amp: 0.045, ph: 2.1 },
        { kx: 22, ky: -17, amp: 0.032, ph: 0.7 }
      ];

      var tau = Math.PI * 2;
      for (var y = 0; y < size; y++) {
        var v = y / size;
        for (var x = 0; x < size; x++) {
          var u = x / size;
          var dhdu = 0;
          var dhdv = 0;
          for (var w = 0; w < waves.length; w++) {
            var wv = waves[w];
            var theta = tau * (wv.kx * u + wv.ky * v) + wv.ph;
            var c = Math.cos(theta) * wv.amp;
            dhdu += c * wv.kx;
            dhdv += c * wv.ky;
          }
          // 归一化切线空间法线，适度增强波峰光泽层次
          var nx = -dhdu * 0.22;
          var ny = -dhdv * 0.22;
          var nz = 1.0;
          var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
          nx /= len;
          ny /= len;
          nz /= len;

          var idx = (y * size + x) * 4;
          data[idx]     = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      var tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
      tex.needsUpdate = true;
      return tex;
    }

    function createRealisticWaterBodies() {
      if (typeof THREE.Water !== 'function') return null;
      var waterNormals = createSeamlessWaterNormalMap();
      var waterGroup = new THREE.Group();
      waterGroup.name = 'Fuyun_Realistic_WaterBodies';
      var list = [];

      var initSunDir = sunLight.position.clone().normalize();

      // 1. 钟楼北侧 190m 生态人工湖（精确匹配 architecture.py 有机湖岸曲线，实时倒映钟楼/博观楼/致远楼/垂柳/蓝天！）
      var lakeShape = new THREE.Shape();
      var nPts = 72;
      for (var i = 0; i <= nPts; i++) {
        var ang = (i / nPts) * Math.PI * 2;
        var wobble = 1.0 + 0.06 * Math.sin(ang * 3.0 + 0.4) + 0.04 * Math.cos(ang * 5.0);
        var lx = Math.cos(ang) * 94.0 * wobble;
        var ly = Math.sin(ang) * 23.5 * wobble;
        if (i === 0) lakeShape.moveTo(lx, ly);
        else lakeShape.lineTo(lx, ly);
      }
      var lakeGeo = new THREE.ShapeGeometry(lakeShape);
      var lakeWater = new THREE.Water(lakeGeo, {
        textureWidth: 1024,
        textureHeight: 1024,
        waterNormals: waterNormals,
        sunDirection: initSunDir,
        sunColor: 0xfff7e6,
        waterColor: 0x0b3634,
        distortionScale: 2.35,
        fog: scene.fog !== undefined
      });
      lakeWater.rotation.x = -Math.PI / 2;
      lakeWater.position.set(0.0, 0.145, -125.0);
      lakeWater.material.uniforms['size'].value = 2.6;
      waterGroup.add(lakeWater);
      list.push({ mesh: lakeWater, speed: 0.62, dayColor: 0x0b3634, sunsetColor: 0x16303a, nightColor: 0x05141f });

      // 2. 正南校门内中心半月倒影池（精确匹配 38m×15m 半月石栏，实时清晰倒映汉白玉单孔拱桥、红砖教学楼与行走小人！）
      var pondShape = new THREE.Shape();
      var segs = 48;
      pondShape.moveTo(19.2, 0);
      for (var p = 0; p <= segs; p++) {
        var pa = (p / segs) * Math.PI;
        pondShape.lineTo(Math.cos(pa) * 19.2, Math.sin(pa) * 14.2);
      }
      pondShape.closePath();
      var pondGeo = new THREE.ShapeGeometry(pondShape);
      var pondWater = new THREE.Water(pondGeo, {
        textureWidth: 1024,
        textureHeight: 1024,
        waterNormals: waterNormals,
        sunDirection: initSunDir,
        sunColor: 0xfff8ea,
        waterColor: 0x0e3824,
        distortionScale: 1.45,
        fog: scene.fog !== undefined
      });
      pondWater.rotation.x = -Math.PI / 2;
      pondWater.position.set(0.0, 0.258, 84.8);
      pondWater.material.uniforms['size'].value = 3.8;
      waterGroup.add(pondWater);
      list.push({ mesh: pondWater, speed: 0.45, dayColor: 0x0e3824, sunsetColor: 0x19342c, nightColor: 0x061614 });

      // 3. 中轴三重门黑花岗岩镜面喷泉池（17m × 17m，清澈镜面微澜倒映三重钢构门与喷泉水柱！）
      var poolGeo = new THREE.PlaneGeometry(17.0, 17.0);
      var poolWater = new THREE.Water(poolGeo, {
        textureWidth: 512,
        textureHeight: 512,
        waterNormals: waterNormals,
        sunDirection: initSunDir,
        sunColor: 0xfff8ec,
        waterColor: 0x071a28,
        distortionScale: 1.15,
        fog: scene.fog !== undefined
      });
      poolWater.rotation.x = -Math.PI / 2;
      poolWater.position.set(0.0, 0.552, 10.0);
      poolWater.material.uniforms['size'].value = 4.6;
      waterGroup.add(poolWater);
      list.push({ mesh: poolWater, speed: 0.78, dayColor: 0x071a28, sunsetColor: 0x142030, nightColor: 0x040d18 });

      scene.add(waterGroup);

      return {
        group: waterGroup,
        syncLighting: function (timeKey, sunPosVec, sunHex, seasonKey, weatherKey) {
          var dir = sunPosVec.clone().normalize();
          var distMul = (weatherKey === 'rain') ? 1.75 : (seasonKey === 'winter' ? 0.65 : 1.0);
          for (var k = 0; k < list.length; k++) {
            var item = list[k];
            var u = item.mesh.material.uniforms;
            u['sunDirection'].value.copy(dir);
            u['sunColor'].value.setHex(sunHex);
            var wHex = item.dayColor;
            if (timeKey === 'sunset') wHex = item.sunsetColor;
            else if (timeKey === 'night') wHex = item.nightColor;
            else if (seasonKey === 'winter') wHex = 0x163242;
            else if (weatherKey === 'rain') wHex = 0x0b222c;
            u['waterColor'].value.setHex(wHex);
            u['distortionScale'].value = (k === 0 ? 2.35 : (k === 1 ? 1.45 : 1.15)) * distMul;
          }
        },
        update: function (elapsed, dt) {
          var step = Math.min(dt || 0.016, 0.05);
          for (var k = 0; k < list.length; k++) {
            list[k].mesh.material.uniforms['time'].value += step * list[k].speed;
          }
        }
      };
    }

    // 5b. 实时动态喷泉物理水柱 + 抛物线飞溅水珠 + 扩散水面涟漪系统（三重门喷泉池 + 钟楼人工湖湖心大喷泉！）
    function createAnimatedFountains() {
      var group = new THREE.Group();
      group.name = 'Fuyun_Animated_Fountains';

      // 生成柔和发光水珠粒子贴图
      var c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.35, 'rgba(230,248,255,0.88)');
      g.addColorStop(0.75, 'rgba(190,235,255,0.28)');
      g.addColorStop(1.0, 'rgba(180,230,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      var dropTex = new THREE.CanvasTexture(c);

      function buildFountainSystem(cfg) {
        var count = cfg.particleCount;
        var positions = new Float32Array(count * 3);
        var velocities = new Float32Array(count * 3);
        var ages = new Float32Array(count);
        var lifetimes = new Float32Array(count);
        var jetIndex = new Uint8Array(count);

        function respawnParticle(i, randomProgress) {
          var isCenter = (i < Math.floor(count * cfg.centerRatio));
          var jIdx = isCenter ? 0 : (1 + (i % cfg.ringJets));
          jetIndex[i] = jIdx;

          var ox = cfg.cx;
          var oz = cfg.cz;
          var vx, vy, vz;

          if (isCenter) {
            var a0 = Math.random() * Math.PI * 2;
            var spread = (Math.random() * 0.45 + 0.08) * cfg.centerSpread;
            vx = Math.cos(a0) * spread;
            vz = Math.sin(a0) * spread;
            vy = cfg.centerSpeed * (0.86 + Math.random() * 0.28);
          } else {
            var ang = ((jIdx - 1) / cfg.ringJets) * Math.PI * 2;
            ox += Math.cos(ang) * cfg.ringRadius;
            oz += Math.sin(ang) * cfg.ringRadius;
            var angJitter = ang + (Math.random() - 0.5) * 0.16;
            var outSpd = cfg.ringOutSpeed * (0.82 + Math.random() * 0.34);
            vx = Math.cos(angJitter) * outSpd;
            vz = Math.sin(angJitter) * outSpd;
            vy = cfg.ringUpSpeed * (0.84 + Math.random() * 0.30);
          }

          var life = (2.0 * vy) / cfg.gravity + 0.08;
          lifetimes[i] = life;
          var t = randomProgress ? (Math.random() * life) : 0.0;
          ages[i] = t;

          positions[i * 3]     = ox + vx * t;
          positions[i * 3 + 1] = cfg.baseY + vy * t - 0.5 * cfg.gravity * t * t;
          positions[i * 3 + 2] = oz + vz * t;
          velocities[i * 3]     = vx;
          velocities[i * 3 + 1] = vy - cfg.gravity * t;
          velocities[i * 3 + 2] = vz;
        }

        for (var i = 0; i < count; i++) {
          respawnParticle(i, true);
        }

        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        var mat = new THREE.PointsMaterial({
          color: 0xf0fbff,
          map: dropTex,
          size: cfg.dropSize,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          sizeAttenuation: true
        });
        var points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        group.add(points);

        // 中心主喷泉半透明水雾柱（远看也清晰晶莹饱满）
        var plumeGeo = new THREE.CylinderGeometry(cfg.plumeTopR, cfg.plumeBotR, cfg.plumeH, 14, 1, true);
        plumeGeo.translate(0, cfg.plumeH * 0.5, 0);
        var plumeMat = new THREE.MeshBasicMaterial({
          color: 0xe6f8ff,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        var plume = new THREE.Mesh(plumeGeo, plumeMat);
        plume.position.set(cfg.cx, cfg.baseY, cfg.cz);
        group.add(plume);

        // 水面逐层向外扩散的动态水波涟漪环
        var ripples = [];
        for (var r = 0; r < cfg.rippleCount; r++) {
          var rGeo = new THREE.RingGeometry(0.84, 1.0, 40);
          rGeo.rotateX(-Math.PI / 2);
          var rMat = new THREE.MeshBasicMaterial({
            color: 0xdff5ff,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          var rMesh = new THREE.Mesh(rGeo, rMat);
          rMesh.position.set(cfg.cx, cfg.baseY + 0.025, cfg.cz);
          group.add(rMesh);
          ripples.push({ mesh: rMesh, mat: rMat, phase: r / cfg.rippleCount });
        }

        return {
          cfg: cfg,
          geo: geo,
          mat: mat,
          plume: plume,
          plumeMat: plumeMat,
          ripples: ripples,
          positions: positions,
          velocities: velocities,
          ages: ages,
          lifetimes: lifetimes,
          respawnParticle: respawnParticle
        };
      }

      // 1. 中轴标志性建筑 · 三重门镜面喷泉池（Three.js: x=0, y=0.55, z=10.0）
      var centralFountain = buildFountainSystem({
        cx: 0.0,
        cz: 10.0,
        baseY: 0.55,
        particleCount: 1500,
        centerRatio: 0.34,
        ringJets: 8,
        ringRadius: 2.1,
        centerSpeed: 11.2,
        centerSpread: 0.95,
        ringUpSpeed: 9.2,
        ringOutSpeed: 2.35,
        gravity: 9.8,
        dropSize: 0.42,
        plumeBotR: 0.16,
        plumeTopR: 0.52,
        plumeH: 5.4,
        rippleCount: 4,
        rippleMinR: 1.2,
        rippleMaxR: 7.4,
        rippleSpeed: 0.42
      });

      // 2. 钟楼北侧 190 米人工湖 · 湖心大型景观喷泉（Three.js: x=-4.0, y=0.14, z=-124.0）
      var lakeFountain = buildFountainSystem({
        cx: -4.0,
        cz: -124.0,
        baseY: 0.14,
        particleCount: 1300,
        centerRatio: 0.38,
        ringJets: 12,
        ringRadius: 0.8,
        centerSpeed: 12.6,
        centerSpread: 1.25,
        ringUpSpeed: 9.6,
        ringOutSpeed: 2.9,
        gravity: 9.8,
        dropSize: 0.52,
        plumeBotR: 0.22,
        plumeTopR: 0.78,
        plumeH: 7.0,
        rippleCount: 4,
        rippleMinR: 1.4,
        rippleMaxR: 10.5,
        rippleSpeed: 0.34
      });

      var systems = [centralFountain, lakeFountain];
      scene.add(group);

      return {
        group: group,
        setNightTint: function (nf) {
          // 夜景模式下为喷泉水花赋予温润霓虹浅金蓝水景灯光！
          var dayCol = new THREE.Color(0xf0fbff);
          var nightCol = new THREE.Color(0x9be6ff);
          var cMix = dayCol.clone().lerp(nightCol, nf);
          systems.forEach(function (sys) {
            sys.mat.color.copy(cMix);
            sys.plumeMat.color.copy(cMix);
            sys.plumeMat.opacity = 0.28 + nf * 0.22;
          });
        },
        update: function (elapsed, dt) {
          var step = Math.min(dt || 0.016, 0.05);
          for (var s = 0; s < systems.length; s++) {
            var sys = systems[s];
            var cfg = sys.cfg;
            var pos = sys.positions;
            var vel = sys.velocities;
            var ages = sys.ages;
            var pulse = 1.0 + 0.12 * Math.sin(elapsed * 1.7 + s * 1.9);

            for (var i = 0; i < cfg.particleCount; i++) {
              ages[i] += step;
              var i3 = i * 3;
              vel[i3 + 1] -= cfg.gravity * step;
              pos[i3]     += vel[i3] * step;
              pos[i3 + 1] += vel[i3 + 1] * step;
              pos[i3 + 2] += vel[i3 + 2] * step;

              if (pos[i3 + 1] <= cfg.baseY || ages[i] >= sys.lifetimes[i]) {
                sys.respawnParticle(i, false);
                // 随水压韵律微调初速度，让喷泉起伏灵动！
                vel[i3 + 1] *= pulse;
              }
            }
            sys.geo.attributes.position.needsUpdate = true;

            // 水雾主柱脉动 + 轻柔旋转
            sys.plume.scale.set(
              0.92 + 0.10 * Math.sin(elapsed * 3.1 + s),
              pulse,
              0.92 + 0.10 * Math.cos(elapsed * 2.7 + s)
            );
            sys.plume.rotation.y = elapsed * 0.8;

            // 水面涟漪逐层向外晕开消散
            for (var r = 0; r < sys.ripples.length; r++) {
              var rp = sys.ripples[r];
              var u = (elapsed * cfg.rippleSpeed + rp.phase) % 1.0;
              var rad = cfg.rippleMinR + u * (cfg.rippleMaxR - cfg.rippleMinR);
              rp.mesh.scale.set(rad, 1, rad);
              rp.mat.opacity = (1.0 - u) * (1.0 - u) * 0.42;
            }
          }
        }
      };
    }

    // 5c. 动态天气 & 四季飘落粒子系统（3D 漫天飞雪 / 斜织大雨 + 湖面雨点涟漪 / 春季粉花瓣 / 秋季金黄落叶）
    function createWeatherSystem() {
      var group = new THREE.Group();
      group.name = 'Fuyun_Weather_System';

      function makeSoftParticleTex(innerCol, midCol, outerCol) {
        var c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        var ctx = c.getContext('2d');
        var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0.0, innerCol);
        g.addColorStop(0.45, midCol);
        g.addColorStop(1.0, outerCol);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        var t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
      }

      var AREA_XZ = 170;
      var AREA_Y = 62;

      // 1) 实时 3D 下雨（3,400 条斜织雨丝，始终环绕视角/小人所在区域）
      var rainCount = 3400;
      var rainPos = new Float32Array(rainCount * 6);
      var rainBase = new Float32Array(rainCount * 3);
      var rainSpd = new Float32Array(rainCount);
      for (var i = 0; i < rainCount; i++) {
        rainBase[i * 3]     = (Math.random() - 0.5) * AREA_XZ;
        rainBase[i * 3 + 1] = Math.random() * AREA_Y;
        rainBase[i * 3 + 2] = (Math.random() - 0.5) * AREA_XZ;
        rainSpd[i] = 36 + Math.random() * 18;
      }
      var rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
      var rainMat = new THREE.LineBasicMaterial({
        color: 0xd6ecff,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
      });
      var rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.frustumCulled = false;
      rainLines.visible = false;
      group.add(rainLines);

      // 雨滴击打水面/地面的动态扩散涟漪环
      var splashCount = 44;
      var splashes = [];
      var splashGeo = new THREE.RingGeometry(0.18, 0.28, 20);
      splashGeo.rotateX(-Math.PI / 2);
      for (var sp = 0; sp < splashCount; sp++) {
        var spMat = new THREE.MeshBasicMaterial({
          color: 0xd8f0ff,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        var spMesh = new THREE.Mesh(splashGeo, spMat);
        spMesh.visible = false;
        group.add(spMesh);
        splashes.push({
          mesh: spMesh,
          mat: spMat,
          age: Math.random(),
          life: 0.45 + Math.random() * 0.45,
          ox: (Math.random() - 0.5) * 80,
          oz: (Math.random() - 0.5) * 80
        });
      }

      // 2) 电影级写实 3D 立体降雪系统（全程紧贴相机景深包裹，航拍/地面/小人漫步全视角清晰漫天鹅毛大雪 + 3D 体积光感 + 景深虚化！）
      function makeRealisticSnowTex(style) {
        var c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        var ctx = c.getContext('2d');
        ctx.translate(64, 64);

        if (style === 'flake') {
          // 真实鹅毛雪片：柔和不规则多瓣立体雪簇（上亮白、下微冷蓝影，打破假圆点/假剪纸感！）
          var lobes = [
            [0, -4, 30, 0.96], [-18, -10, 20, 0.86], [19, -8, 19, 0.86],
            [-14, 14, 21, 0.82], [15, 13, 20, 0.82], [2, -22, 16, 0.88],
            [-2, 20, 17, 0.74], [-24, 3, 13, 0.70], [24, 4, 13, 0.70]
          ];
          for (var i = 0; i < lobes.length; i++) {
            var lx = lobes[i][0], ly = lobes[i][1], lr = lobes[i][2], la = lobes[i][3];
            var g = ctx.createRadialGradient(lx - lr * 0.18, ly - lr * 0.22, lr * 0.08, lx, ly, lr);
            g.addColorStop(0.0, 'rgba(255,255,255,' + la + ')');
            g.addColorStop(0.55, 'rgba(235,244,255,' + (la * 0.68) + ')');
            g.addColorStop(1.0, 'rgba(205,224,246,0.0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(lx, ly, lr, 0, Math.PI * 2);
            ctx.fill();
          }
          // 细腻内部结晶高光丝
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2.0;
          ctx.lineCap = 'round';
          for (var a = 0; a < 6; a++) {
            var ang = (a / 6) * Math.PI * 2 + 0.25;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * 38, Math.sin(ang) * 38);
            ctx.stroke();
          }
        } else if (style === 'bokeh') {
          // 贴近镜头的前景柔焦景深雪片（像真实单反/电影镜头拍到的前景虚化大雪花）
          var bg = ctx.createRadialGradient(-6, -6, 4, 0, 0, 56);
          bg.addColorStop(0.0, 'rgba(255,255,255,0.78)');
          bg.addColorStop(0.48, 'rgba(242,248,255,0.46)');
          bg.addColorStop(0.78, 'rgba(224,238,252,0.18)');
          bg.addColorStop(1.0, 'rgba(210,230,250,0.0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(0, 0, 56, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 远景密集飘雪颗粒（带高对比度亮核，在灰蓝冬空下也清晰锐利）
          var pg = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
          pg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
          pg.addColorStop(0.45, 'rgba(240,248,255,0.78)');
          pg.addColorStop(1.0, 'rgba(220,236,252,0.0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(0, 0, 48, 0, Math.PI * 2);
          ctx.fill();
        }

        var t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
      }

      function createRealisticSnowLayer(cfg) {
        var count = cfg.count;
        var pos = new Float32Array(count * 3);
        var base = new Float32Array(count * 3);
        var sizes = new Float32Array(count);
        var spins = new Float32Array(count);
        var phases = new Float32Array(count);
        var speeds = new Float32Array(count);

        for (var i = 0; i < count; i++) {
          base[i * 3]     = (Math.random() - 0.5) * cfg.areaXZ;
          base[i * 3 + 1] = (Math.random() - 0.5) * cfg.areaY;
          base[i * 3 + 2] = (Math.random() - 0.5) * cfg.areaXZ;
          sizes[i] = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
          spins[i] = (Math.random() - 0.5) * 2.8;
          phases[i] = Math.random() * Math.PI * 2;
          speeds[i] = cfg.minSpeed + Math.random() * (cfg.maxSpeed - cfg.minSpeed);
        }

        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('aSpin', new THREE.BufferAttribute(spins, 1));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

        var uniforms = {
          uTime: { value: 0 },
          uMap: { value: makeRealisticSnowTex(cfg.style) },
          uColor: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: cfg.opacity },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uMinPx: { value: cfg.minPx },
          uMaxPx: { value: cfg.maxPx },
          uFadeStart: { value: cfg.fadeStart },
          uFadeEnd: { value: cfg.fadeEnd }
        };

        var mat = new THREE.ShaderMaterial({
          uniforms: uniforms,
          vertexShader: [
            'attribute float aSize;',
            'attribute float aSpin;',
            'attribute float aPhase;',
            'uniform float uTime;',
            'uniform float uPixelRatio;',
            'uniform float uMinPx;',
            'uniform float uMaxPx;',
            'uniform float uFadeStart;',
            'uniform float uFadeEnd;',
            'varying float vAngle;',
            'varying float vFade;',
            'varying float vSquash;',
            'varying float vShade;',
            'void main() {',
            '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
            '  float dist = max(-mvPos.z, 0.1);',
            '  gl_Position = projectionMatrix * mvPos;',
            '  float ptSize = aSize * uPixelRatio * (460.0 / dist);',
            '  gl_PointSize = clamp(ptSize, uMinPx * uPixelRatio, uMaxPx * uPixelRatio);',
            '  vAngle = aPhase + uTime * aSpin;',
            '  // 模拟真实雪片在空中 3D 翻滚变扁的立体透视感',
            '  vSquash = 0.62 + 0.38 * abs(sin(uTime * 1.9 + aPhase * 3.0));',
            '  float nearFade = smoothstep(0.8, 3.2, dist);',
            '  float farFade = 1.0 - smoothstep(uFadeStart, uFadeEnd, dist);',
            '  float groundFade = smoothstep(-0.2, 0.6, position.y);',
            '  vFade = nearFade * farFade * groundFade;',
            '  vShade = 0.88 + 0.12 * sin(uTime * 2.6 + aPhase * 4.0);',
            '}'
          ].join('\n'),
          fragmentShader: [
            'uniform sampler2D uMap;',
            'uniform vec3 uColor;',
            'uniform float uOpacity;',
            'varying float vAngle;',
            'varying float vFade;',
            'varying float vSquash;',
            'varying float vShade;',
            'void main() {',
            '  vec2 uv = gl_PointCoord - vec2(0.5);',
            '  float c = cos(vAngle);',
            '  float s = sin(vAngle);',
            '  vec2 ruv = vec2((uv.x * c - uv.y * s), (uv.x * s + uv.y * c) / max(vSquash, 0.45)) + vec2(0.5);',
            '  if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;',
            '  vec4 tex = texture2D(uMap, ruv);',
            '  float alpha = tex.a * uOpacity * vFade;',
            '  if (alpha < 0.02) discard;',
            '  // 上亮下微冷的立体雪片受光渐变',
            '  vec3 litCol = mix(uColor * 0.88, uColor * 1.06, 1.0 - gl_PointCoord.y) * vShade;',
            '  gl_FragColor = vec4(tex.rgb * litCol, alpha);',
            '}'
          ].join('\n'),
          transparent: true,
          depthWrite: false
        });

        var pts = new THREE.Points(geo, mat);
        pts.frustumCulled = false;
        pts.visible = false;
        group.add(pts);

        return {
          pts: pts,
          geo: geo,
          uniforms: uniforms,
          cfg: cfg,
          pos: pos,
          base: base,
          speeds: speeds,
          phases: phases
        };
      }

      var snowLayers = [
        // 第 1 层：镜头前景虚化大雪片（模拟真实电影摄影机前景景深散景雪）
        createRealisticSnowLayer({
          style: 'bokeh', count: 480, areaXZ: 28, areaY: 22,
          minSize: 0.14, maxSize: 0.28, minPx: 7.0, maxPx: 26.0,
          minSpeed: 1.8, maxSpeed: 3.1, opacity: 0.72,
          fadeStart: 12.0, fadeEnd: 24.0, swayAmp: 1.15
        }),
        // 第 2 层：中近景主力翻滚立体鹅毛雪片（3,400 片，航拍与步行视角都极其饱满清晰！）
        createRealisticSnowLayer({
          style: 'flake', count: 3400, areaXZ: 76, areaY: 54,
          minSize: 0.12, maxSize: 0.26, minPx: 3.6, maxPx: 14.5,
          minSpeed: 2.3, maxSpeed: 4.2, opacity: 0.94,
          fadeStart: 36.0, fadeEnd: 68.0, swayAmp: 1.65
        }),
        // 第 3 层：大范围风雪幕帘（3,800 片，覆盖整个视野纵深，漫天大雪氛围拉满！）
        createRealisticSnowLayer({
          style: 'powder', count: 3800, areaXZ: 175, areaY: 110,
          minSize: 0.15, maxSize: 0.30, minPx: 2.2, maxPx: 7.5,
          minSpeed: 3.0, maxSpeed: 5.2, opacity: 0.78,
          fadeStart: 78.0, fadeEnd: 155.0, swayAmp: 2.35
        })
      ];

      // 3) 四季氛围飘落粒子（春季粉蔷薇花瓣 / 秋季金黄法桐落叶）
      var ambientCount = 720;
      var ambPos = new Float32Array(ambientCount * 3);
      var ambBase = new Float32Array(ambientCount * 3);
      var ambSpd = new Float32Array(ambientCount);
      var ambPhase = new Float32Array(ambientCount);
      for (var a = 0; a < ambientCount; a++) {
        ambBase[a * 3]     = (Math.random() - 0.5) * 140;
        ambBase[a * 3 + 1] = Math.random() * 34;
        ambBase[a * 3 + 2] = (Math.random() - 0.5) * 140;
        ambSpd[a] = 1.1 + Math.random() * 1.4;
        ambPhase[a] = Math.random() * Math.PI * 2;
      }
      var ambGeo = new THREE.BufferGeometry();
      ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
      var ambMat = new THREE.PointsMaterial({
        color: 0xff8bb4,
        map: makeSoftParticleTex('rgba(255,255,255,1)', 'rgba(255,235,240,0.88)', 'rgba(255,220,230,0)'),
        size: 0.42,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        sizeAttenuation: true
      });
      var ambPoints = new THREE.Points(ambGeo, ambMat);
      ambPoints.frustumCulled = false;
      ambPoints.visible = false;
      group.add(ambPoints);

      scene.add(group);

      var modeWeather = 'clear';
      var modeSeason = 'summer';

      function wrapOffset(val, halfSpan) {
        var span = halfSpan * 2;
        var r = ((val + halfSpan) % span + span) % span;
        return r - halfSpan;
      }

      return {
        setState: function (seasonKey, weatherKey, timeKey) {
          modeSeason = seasonKey;
          modeWeather = weatherKey;
          rainLines.visible = (weatherKey === 'rain');
          var snowTint = (timeKey === 'sunset') ? 0xffdfd0 : (timeKey === 'night' ? 0xc2d8f5 : 0xf7fbff);
          for (var sl = 0; sl < snowLayers.length; sl++) {
            snowLayers[sl].pts.visible = (weatherKey === 'snow');
            snowLayers[sl].uniforms.uColor.value.setHex(snowTint);
          }
          for (var j = 0; j < splashes.length; j++) {
            splashes[j].mesh.visible = (weatherKey === 'rain');
          }
          if (weatherKey === 'clear' && (seasonKey === 'spring' || seasonKey === 'autumn')) {
            ambPoints.visible = true;
            ambMat.color.setHex(seasonKey === 'spring' ? 0xff7eb3 : 0xf2a029);
            ambMat.size = (seasonKey === 'spring') ? 0.38 : 0.48;
          } else {
            ambPoints.visible = false;
          }
        },
        update: function (elapsed, dt) {
          var step = Math.min(dt || 0.016, 0.05);
          // 雨雪以当前相机位置为中心 360° 景深包裹（无论高空航拍 150m 还是地面步行，眼前漫天风雪/大雨都清晰立体！）
          var camX = camera.position.x;
          var camY = camera.position.y;
          var camZ = camera.position.z;
          var focusX = walkState.active ? walkState.pos.x : controls.target.x;
          var focusZ = walkState.active ? walkState.pos.z : controls.target.z;
          var halfXZ = AREA_XZ * 0.5;
          var halfY = AREA_Y * 0.5;

          if (modeWeather === 'rain') {
            var windX = -5.8;
            var windZ = 1.6;
            for (var i = 0; i < rainCount; i++) {
              rainBase[i * 3]     += windX * step;
              rainBase[i * 3 + 1] -= rainSpd[i] * step;
              rainBase[i * 3 + 2] += windZ * step;

              var wx = camX + wrapOffset(rainBase[i * 3] - camX, halfXZ);
              var wy = camY + wrapOffset(rainBase[i * 3 + 1] - camY, halfY);
              var wz = camZ + wrapOffset(rainBase[i * 3 + 2] - camZ, halfXZ);
              if (wy < 0.3) wy += AREA_Y;

              var i6 = i * 6;
              rainPos[i6]     = wx;
              rainPos[i6 + 1] = wy;
              rainPos[i6 + 2] = wz;
              rainPos[i6 + 3] = wx + windX * 0.036;
              rainPos[i6 + 4] = wy - rainSpd[i] * 0.036;
              rainPos[i6 + 5] = wz + windZ * 0.036;
            }
            rainGeo.attributes.position.needsUpdate = true;

            for (var sp = 0; sp < splashes.length; sp++) {
              var sObj = splashes[sp];
              sObj.age += step;
              if (sObj.age >= sObj.life) {
                sObj.age = 0;
                sObj.ox = focusX + (Math.random() - 0.5) * 90;
                sObj.oz = focusZ + (Math.random() - 0.5) * 90;
                sObj.mesh.position.set(sObj.ox, 0.28, sObj.oz);
              }
              var u = sObj.age / sObj.life;
              var sc = 0.5 + u * 3.8;
              sObj.mesh.scale.set(sc, 1, sc);
              sObj.mat.opacity = (1.0 - u) * 0.52;
            }
          }

          if (modeWeather === 'snow') {
            // 随时间微幅起伏的自然阵风（让大雪呈波浪状斜飘、旋舞）
            var gustX = -2.2 + Math.sin(elapsed * 0.42) * 1.65;
            var gustZ = 0.65 + Math.cos(elapsed * 0.31) * 1.15;
            for (var sl = 0; sl < snowLayers.length; sl++) {
              var ly = snowLayers[sl];
              ly.uniforms.uTime.value = elapsed;
              var lHalfXZ = ly.cfg.areaXZ * 0.5;
              var lHalfY = ly.cfg.areaY * 0.5;
              var lBase = ly.base;
              var lPos = ly.pos;
              var lSpd = ly.speeds;
              var lPh = ly.phases;
              var sway = ly.cfg.swayAmp;

              for (var s = 0; s < ly.cfg.count; s++) {
                var ph = lPh[s];
                var s3 = s * 3;
                lBase[s3]     += (gustX + Math.sin(elapsed * 1.15 + ph) * sway) * step;
                lBase[s3 + 1] -= lSpd[s] * step;
                lBase[s3 + 2] += (gustZ + Math.cos(elapsed * 0.92 + ph * 1.37) * sway) * step;

                lPos[s3]     = camX + wrapOffset(lBase[s3] - camX, lHalfXZ);
                lPos[s3 + 1] = camY + wrapOffset(lBase[s3 + 1] - camY, lHalfY);
                lPos[s3 + 2] = camZ + wrapOffset(lBase[s3 + 2] - camZ, lHalfXZ);
              }
              ly.geo.attributes.position.needsUpdate = true;
            }
          }

          if (ambPoints.visible) {
            var aHalf = 70;
            for (var a = 0; a < ambientCount; a++) {
              var ap = ambPhase[a];
              ambBase[a * 3]     += (Math.sin(elapsed * 1.1 + ap) * 2.2 + 1.2) * step;
              ambBase[a * 3 + 1] -= ambSpd[a] * step;
              ambBase[a * 3 + 2] += Math.cos(elapsed * 0.85 + ap) * 1.8 * step;
              if (ambBase[a * 3 + 1] < 0) ambBase[a * 3 + 1] += 34;

              ambPos[a * 3]     = focusX + wrapOffset(ambBase[a * 3] - focusX, aHalf);
              ambPos[a * 3 + 1] = 0.4 + ambBase[a * 3 + 1];
              ambPos[a * 3 + 2] = focusZ + wrapOffset(ambBase[a * 3 + 2] - focusZ, aHalf);
            }
            ambGeo.attributes.position.needsUpdate = true;
          }
        }
      };
    }

    // 6. 阻尼轨道控制器
    var controls;
    if (THREE.OrbitControls) {
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.minDistance = 10;
      controls.maxDistance = 760;
      controls.target.set(-12, 8, -10);
      controls.autoRotate = false;
      controls.autoRotateSpeed = 0.5;
      controls.update();
    } else {
      controls = {
        target: new THREE.Vector3(0, 8, 8),
        autoRotate: false,
        update: function () { camera.lookAt(this.target); }
      };
    }

    // 7. 严格匹配 7 张实拍照片的 9 大精品机位预设
    var CAMERA_PRESETS = {
      overview: {
        // 1:1 匹配全校 500 亩带标注航拍全景（西起善华公寓/阳光体育馆/西操场，东至东操场/惠盛餐厅/东侧6栋宿舍）
        pos: new THREE.Vector3(-12, 148, 345),
        target: new THREE.Vector3(-12, 6, -10)
      },
      gate: {
        pos: new THREE.Vector3(0, 13.5, 160),
        target: new THREE.Vector3(0, 6.5, 111)
      },
      bridge: {
        pos: new THREE.Vector3(15.5, 2.6, 80.5),
        target: new THREE.Vector3(-14.0, 5.0, 73.0)
      },
      landmark: {
        pos: new THREE.Vector3(14.5, 4.4, 30.0),
        target: new THREE.Vector3(-2.2, 8.2, -18)
      },
      lake: {
        pos: new THREE.Vector3(36.0, 5.2, -134.0),
        target: new THREE.Vector3(-12.0, 14.5, -76.0)
      },
      boguan: {
        pos: new THREE.Vector3(-76.0, 5.6, 96.5),
        target: new THREE.Vector3(-78.2, 8.2, 73.2)
      },
      cafeteria: {
        pos: new THREE.Vector3(-129.0, 4.4, -52.0),
        target: new THREE.Vector3(-166.0, 6.8, -92.0)
      },
      gym: {
        pos: new THREE.Vector3(-258.0, 4.8, 114.5),
        target: new THREE.Vector3(-258.0, 8.8, 64.0)
      },
      flowers: {
        pos: new THREE.Vector3(-82.0, 2.2, 118.2),
        target: new THREE.Vector3(-168.0, 3.2, 112.5)
      },
      stadium: {
        pos: new THREE.Vector3(192.0, 5.5, 22.0),
        target: new THREE.Vector3(125.0, 6.2, 22.0)
      }
    };

    var cameraAnim = null;
    function flyTo(pos, target, duration) {
      cameraAnim = {
        startTime: performance.now(),
        duration: duration || 1100,
        fromPos: camera.position.clone(),
        toPos: pos.clone(),
        fromTarget: controls.target.clone(),
        toTarget: target.clone()
      };
    }

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    renderer.domElement.addEventListener('pointerdown', function () {
      cameraAnim = null;
    });

    // 8. 四大物理光照时段（同步切换天空穹顶、HDR反射贴图、太阳高度、夜景教室与路灯）
    var TIME_PRESETS = {
      morning: {
        topColor: 0x3b84cf,
        bottomColor: 0xffe2be,
        envTop: '#3b84cf', envHor: '#ffe2be', envGnd: '#6b6f59',
        fogColor: 0xf4dfca,
        fogDensity: 0.00125,
        sunPos: [185, 78, 105],
        sunColor: 0xffd29e,
        sunIntensity: 1.32,
        hemiSky: 0xffe8d6,
        hemiGround: 0x6b6f59,
        hemiIntensity: 0.65,
        exposure: 1.04,
        nightFactor: 0.0
      },
      noon: {
        topColor: 0x1b6ed6,
        bottomColor: 0xd6ecff,
        envTop: '#1b6ed6', envHor: '#cfe7ff', envGnd: '#69785d',
        fogColor: 0xd2e7fa,
        fogDensity: 0.00072,
        sunPos: [135, 165, 125],
        sunColor: 0xfff4e0,
        sunIntensity: 1.48,
        hemiSky: 0xcfe4fa,
        hemiGround: 0x4b5340,
        hemiIntensity: 0.26,
        exposure: 0.88,
        nightFactor: 0.0
      },
      sunset: {
        topColor: 0x263868,
        bottomColor: 0xf08a52,
        envTop: '#263868', envHor: '#f08a52', envGnd: '#4c4246',
        fogColor: 0xde8d62,
        fogDensity: 0.00135,
        sunPos: [-195, 52, 78],
        sunColor: 0xff894a,
        sunIntensity: 1.38,
        hemiSky: 0xffa676,
        hemiGround: 0x4d4347,
        hemiIntensity: 0.56,
        exposure: 1.0,
        nightFactor: 0.36
      },
      night: {
        topColor: 0x050a18,
        bottomColor: 0x152542,
        envTop: '#050a18', envHor: '#192b4c', envGnd: '#161c26',
        fogColor: 0x0e192d,
        fogDensity: 0.00155,
        sunPos: [-90, 145, -110],
        sunColor: 0x7ea6de,
        sunIntensity: 0.42,
        hemiSky: 0x2b436e,
        hemiGround: 0x181f2c,
        hemiIntensity: 0.44,
        exposure: 0.96,
        nightFactor: 1.0
      }
    };

    var currentTimeKey = 'noon';
    var currentSeasonKey = 'summer';
    var currentWeatherKey = 'clear';

    var SEASON_PROFILES = {
      spring: {
        grassTint: [1.08, 1.16, 0.90],
        farmTint: [1.06, 1.12, 0.92],
        deciduous: 0xd8f5b2,
        willow: 0xdff8a8,
        boxwood: 0xd0f0b4,
        roseFoliage: 0xd6f4b8,
        roseBloom: 0xffd2e0,
        snowBase: 0.0,
        sunTint: 0xfff8ee,
        skyShiftTop: 0x247be0,
        skyShiftBot: 0xe2f2ff
      },
      summer: {
        grassTint: [1.0, 1.0, 1.0],
        farmTint: [1.0, 1.0, 1.0],
        deciduous: 0xffffff,
        willow: 0xffffff,
        boxwood: 0xffffff,
        roseFoliage: 0xffffff,
        roseBloom: 0xffffff,
        snowBase: 0.0,
        sunTint: 0xfff8ec,
        skyShiftTop: 0x1b6ed6,
        skyShiftBot: 0xd6ecff
      },
      autumn: {
        grassTint: [1.22, 0.94, 0.56],
        farmTint: [1.28, 1.02, 0.62],
        deciduous: 0xffa834,
        willow: 0xebd048,
        boxwood: 0xaab868,
        roseFoliage: 0xc2aa58,
        roseBloom: 0xc87a6e,
        snowBase: 0.0,
        sunTint: 0xffe0b2,
        skyShiftTop: 0x2762b0,
        skyShiftBot: 0xf4dec2
      },
      winter: {
        grassTint: [0.82, 0.86, 0.80],
        farmTint: [0.85, 0.88, 0.92],
        deciduous: 0xcfdce8,
        willow: 0xc4d4e0,
        boxwood: 0x9ab4b8,
        roseFoliage: 0xaabac2,
        roseBloom: 0xdce4ee,
        snowBase: 0.88,
        sunTint: 0xeaf4ff,
        skyShiftTop: 0x4c6b94,
        skyShiftBot: 0xdbe6f2
      }
    };

    function applyEnvironmentState() {
      var p = TIME_PRESETS[currentTimeKey] || TIME_PRESETS.noon;
      var s = SEASON_PROFILES[currentSeasonKey] || SEASON_PROFILES.summer;
      var isRain = (currentWeatherKey === 'rain');
      var isSnow = (currentWeatherKey === 'snow');

      // 1. 组合时段 + 四季 + 天气的天空、雾气与太阳光照
      var topCol = new THREE.Color(p.topColor);
      var botCol = new THREE.Color(p.bottomColor);
      var fogCol = new THREE.Color(p.fogColor);
      var sunCol = new THREE.Color(p.sunColor);

      if (currentTimeKey === 'noon') {
        topCol.setHex(s.skyShiftTop);
        botCol.setHex(s.skyShiftBot);
        sunCol.setHex(s.sunTint);
      } else if (currentSeasonKey === 'winter' && currentTimeKey !== 'night') {
        topCol.lerp(new THREE.Color(0x637d9e), 0.35);
        botCol.lerp(new THREE.Color(0xdbe6f2), 0.45);
      } else if (currentSeasonKey === 'autumn' && currentTimeKey !== 'night') {
        botCol.lerp(new THREE.Color(0xf6d8b4), 0.28);
      }

      var fogDensity = p.fogDensity;
      var sunIntensity = p.sunIntensity;
      var hemiIntensity = p.hemiIntensity;
      var exposure = p.exposure;

      if (isRain) {
        topCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x0a1322 : 0x3b4d63), 0.72);
        botCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x152236 : 0x7c8ea0), 0.72);
        fogCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x101c2d : 0x6f8193), 0.75);
        fogDensity = p.fogDensity * 2.15;
        sunIntensity *= 0.42;
        hemiIntensity *= 0.92;
        exposure *= 0.94;
      } else if (isSnow) {
        // 真实华北降雪阴沉灰蓝冬空（拉开明暗对比，让漫天鹅毛白雪清晰立体、绝不被亮白天空吞掉！）
        topCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x0e1828 : 0x485d75), 0.78);
        botCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x1b2b42 : 0x9aaec4), 0.78);
        fogCol.lerp(new THREE.Color(currentTimeKey === 'night' ? 0x18263b : 0xa6b8cc), 0.75);
        fogDensity = p.fogDensity * 1.65;
        sunIntensity *= 0.62;
        hemiIntensity *= 1.02;
        exposure *= 0.98;
      }

      skyUniforms.topColor.value.copy(topCol);
      skyUniforms.bottomColor.value.copy(botCol);
      skyUniforms.sunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
      skyUniforms.sunGlowColor.value.copy(sunCol);
      skyUniforms.sunGlowStrength.value = (isRain || isSnow || currentTimeKey === 'night') ? 0.14 : (currentTimeKey === 'sunset' ? 0.85 : 0.55);

      if (cloudLayer && cloudLayer.mat) {
        if (isRain) {
          cloudLayer.mat.color.setHex(currentTimeKey === 'night' ? 0x1e2c42 : 0x7d8c9d);
          cloudLayer.mat.opacity = 0.92;
        } else if (isSnow) {
          cloudLayer.mat.color.setHex(currentTimeKey === 'night' ? 0x3b4f6e : 0xe4edf7);
          cloudLayer.mat.opacity = 0.86;
        } else {
          cloudLayer.mat.color.setHex(currentTimeKey === 'sunset' ? 0xffd0a8 : (currentTimeKey === 'night' ? 0x26395a : 0xffffff));
          cloudLayer.mat.opacity = (currentTimeKey === 'night') ? 0.25 : 0.72;
        }
      }

      // 切换真实 4K HDRI 照片穹顶（晴日/清晨/黄昏直接呈现真实 Kloofendal/Qwantani 立体积云！）
      if (typeof hdriSkyMesh !== 'undefined') {
        var useRealHdriDome = false;
        if (currentTimeKey === 'sunset' && hdriSkySunsetTex) {
          hdriSkyMat.map = hdriSkySunsetTex;
          hdriSkyMat.color.setHex(isRain ? 0x6f7a88 : (isSnow ? 0x9aa6b4 : 0xffffff));
          useRealHdriDome = true;
        } else if (currentTimeKey !== 'night' && hdriSkyDayTex) {
          hdriSkyMat.map = hdriSkyDayTex;
          if (isRain) hdriSkyMat.color.setHex(0x637384);
          else if (isSnow) hdriSkyMat.color.setHex(0x889cb2);
          else if (currentTimeKey === 'morning') hdriSkyMat.color.setHex(0xffe8cc);
          else if (currentSeasonKey === 'autumn') hdriSkyMat.color.setHex(0xffefd8);
          else hdriSkyMat.color.setHex(0xffffff);
          useRealHdriDome = true;
        }
        hdriSkyMat.needsUpdate = true;
        hdriSkyMesh.visible = useRealHdriDome;
        if (cloudLayer && cloudLayer.group) {
          cloudLayer.group.visible = !useRealHdriDome || isRain || isSnow;
        }
      }

      var envKey = currentTimeKey + '_' + currentSeasonKey + '_' + currentWeatherKey;
      setSkyEnvironment(envKey, '#' + topCol.getHexString(), '#' + botCol.getHexString(), p.envGnd);

      scene.fog.color.copy(fogCol);
      scene.fog.density = fogDensity;

      sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
      sunLight.color.copy(sunCol);
      sunLight.intensity = sunIntensity;

      hemiLight.color.setHex(isSnow ? 0xe4effc : p.hemiSky);
      hemiLight.groundColor.setHex(currentSeasonKey === 'winter' ? 0xb4c2d0 : p.hemiGround);
      hemiLight.intensity = hemiIntensity;
      renderer.toneMappingExposure = exposure;

      // 2. 更新四季草坪/屋顶积雪/雨天湿润反光着色器参数
      envShaderUniforms.uGrassTint.value.setRGB(s.grassTint[0], s.grassTint[1], s.grassTint[2]);
      envShaderUniforms.uFarmTint.value.setRGB(s.farmTint[0], s.farmTint[1], s.farmTint[2]);
      envShaderUniforms.uSnowCover.value = isSnow ? Math.max(s.snowBase, 0.58) : s.snowBase;
      envShaderUniforms.uWetness.value = isRain ? 0.82 : 0.0;

      // 3. 更新全校树叶、垂柳、冬青、蔷薇花墙四季色彩（秋季金黄浓郁、冬季挂霜覆雪、春季嫩绿繁花！）
      for (var fi = 0; fi < foliageCardMats.length; fi++) {
        var fItem = foliageCardMats[fi];
        var hex = s.deciduous;
        if (fItem.kind === 'willow') hex = s.willow;
        else if (fItem.kind === 'boxwood') hex = s.boxwood;
        else if (fItem.kind === 'rose_foliage') hex = s.roseFoliage;
        else if (fItem.kind === 'rose_bloom') hex = s.roseBloom;
        fItem.mat.color.setHex(hex);
        if (currentSeasonKey === 'autumn' && (fItem.kind === 'deciduous' || fItem.kind === 'willow')) {
          fItem.mat.emissive.setHex(fItem.kind === 'deciduous' ? 0x7c3e04 : 0x755808);
          fItem.mat.emissiveIntensity = (currentTimeKey === 'night') ? 0.08 : 0.34;
        } else if (currentSeasonKey === 'winter' || isSnow) {
          fItem.mat.emissive.setHex(0x88a4be);
          fItem.mat.emissiveIntensity = (currentSeasonKey === 'winter' ? 0.28 : 0.14) * (currentTimeKey === 'night' ? 0.35 : 1.0);
        } else {
          fItem.mat.emissive.setHex(0x000000);
          fItem.mat.emissiveIntensity = 0.0;
        }
      }

      // 4. 下雨时路面与石材广场呈现逼真雨后湿润镜面反光
      for (var wi = 0; wi < wetSurfaceMats.length; wi++) {
        var wItem = wetSurfaceMats[wi];
        wItem.mat.roughness = isRain ? Math.max(0.14, wItem.baseRough * 0.32) : wItem.baseRough;
        wItem.mat.envMapIntensity = isRain ? 1.85 : wItem.baseEnv;
      }

      var nf = p.nightFactor;
      if (campus && campus.animatables) {
        campus.animatables.glassMat.emissiveIntensity = nf * 0.88;
        campus.animatables.glassDarkMat.emissiveIntensity = nf * 0.48;
        campus.animatables.lampBulbMat.emissiveIntensity = 0.15 + nf * 2.4;
        campus.animatables.streetLightPoints.forEach(function (pt) {
          pt.intensity = nf * 1.5;
        });
      }
      blenderGlassMats.forEach(function (gm) {
        gm.emissiveIntensity = nf * 0.72;
      });
      if (campus && campus.animatables && campus.animatables.waters) {
        campus.animatables.waters.syncLighting(currentTimeKey, sunLight.position, sunCol.getHex(), currentSeasonKey, currentWeatherKey);
      }
      if (campus && campus.animatables && campus.animatables.fountains) {
        campus.animatables.fountains.setNightTint(nf);
      }
      if (campus && campus.animatables && campus.animatables.weather) {
        campus.animatables.weather.setState(currentSeasonKey, currentWeatherKey, currentTimeKey);
      }
    }

    function applyTimePreset(key) {
      currentTimeKey = key;
      applyEnvironmentState();
    }

    // 9. 3D 浮动建筑标签（由 finishStartupWithCampus 异步填充）
    var showLabels = true;
    var labelElements = [];

    var projVec = new THREE.Vector3();
    function updateLabels() {
      if (!showLabels) {
        labelsLayer.style.display = 'none';
        return;
      }
      labelsLayer.style.display = 'block';
      var w = window.innerWidth;
      var h = window.innerHeight;
      for (var i = 0; i < labelElements.length; i++) {
        var item = labelElements[i];
        projVec.copy(item.meta.labelPos);
        projVec.project(camera);
        var behind = projVec.z > 1.0;
        var sx = (projVec.x * 0.5 + 0.5) * w;
        var sy = (-projVec.y * 0.5 + 0.5) * h;
        if (behind || sx < -80 || sx > w + 80 || sy < -40 || sy > h + 40) {
          item.el.style.opacity = '0';
          item.el.style.pointerEvents = 'none';
        } else {
          item.el.style.opacity = '1';
          item.el.style.pointerEvents = 'auto';
          item.el.style.left = sx + 'px';
          item.el.style.top = sy + 'px';
        }
      }
    }

    // 10. 建筑点击详情抽屉
    var infoPanel = document.getElementById('info-panel');
    var infoCategory = document.getElementById('info-category');
    var infoTitle = document.getElementById('info-title');
    var infoDesc = document.getElementById('info-desc');
    var infoSpecs = document.getElementById('info-specs');
    var selectedMeta = null;

    function selectBuilding(meta) {
      selectedMeta = meta;
      infoCategory.textContent = meta.category;
      infoTitle.textContent = meta.name;
      infoDesc.textContent = meta.desc;
      infoSpecs.innerHTML = '';
      meta.specs.forEach(function (sp) {
        var div = document.createElement('div');
        div.className = 'spec-item';
        div.innerHTML = '<div class="spec-label">' + sp.label + '</div><div class="spec-value">' + sp.value + '</div>';
        infoSpecs.appendChild(div);
      });
      infoPanel.classList.remove('hidden');
    }

    document.getElementById('btn-close-info').addEventListener('click', function () {
      infoPanel.classList.add('hidden');
      selectedMeta = null;
    });

    document.getElementById('btn-focus-selected').addEventListener('click', function () {
      if (selectedMeta) {
        flyTo(selectedMeta.focusPos, selectedMeta.focusTarget, 1050);
      }
    });

    var raycaster = new THREE.Raycaster();
    var pointer = new THREE.Vector2();
    var downPos = { x: 0, y: 0 };

    renderer.domElement.addEventListener('pointerdown', function (e) {
      downPos.x = e.clientX;
      downPos.y = e.clientY;
    });

    renderer.domElement.addEventListener('pointerup', function (e) {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (!campus) return;
      var hits = raycaster.intersectObjects(campus.clickableMeshes, false);
      if (hits.length > 0) {
        var bId = hits[0].object.userData.buildingId;
        var found = campus.buildingsMeta.find(function (m) { return m.id === bId; });
        if (found) selectBuilding(found);
      }
    });

    // 11. 滏运中学 3D 自由走动小人系统（正版白蓝校服 + 四肢摆动 + 跨拱桥/大台阶地形抬升 + 第一/第三人称）
    function createStudentAvatar() {
      var group = new THREE.Group();
      group.name = 'Fuyun_Student_Avatar';

      var matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.62, metalness: 0.02 });
      var matNavy = new THREE.MeshStandardMaterial({ color: 0x1d2b46, roughness: 0.68, metalness: 0.04 });
      var matRedStripe = new THREE.MeshStandardMaterial({ color: 0xb8352c, roughness: 0.55 });
      var matSkin = new THREE.MeshStandardMaterial({ color: 0xf2c6a0, roughness: 0.58 });
      var matHair = new THREE.MeshStandardMaterial({ color: 0x1a1718, roughness: 0.78 });
      var matShoe = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52 });
      var matBag = new THREE.MeshStandardMaterial({ color: 0x2a3b5c, roughness: 0.72 });

      var bodyPivot = new THREE.Group();
      group.add(bodyPivot);

      // 躯干（滏运中学白蓝校服上衣）
      var torso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.56, 0.23), matWhite);
      torso.position.set(0, 1.07, 0);
      bodyPivot.add(torso);

      // 藏青校服肩部/领口撞色 + 红色细节边条
      var yoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.245), matNavy);
      yoke.position.set(0, 1.29, 0);
      bodyPivot.add(yoke);
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.425, 0.032, 0.248), matRedStripe);
      stripe.position.set(0, 1.21, 0);
      bodyPivot.add(stripe);

      // 校园书包
      var bag = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.38, 0.14), matBag);
      bag.position.set(0, 1.08, -0.17);
      bodyPivot.add(bag);

      // 颈部与头部
      var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 10), matSkin);
      neck.position.set(0, 1.39, 0);
      bodyPivot.add(neck);

      var head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), matSkin);
      head.position.set(0, 1.54, 0);
      bodyPivot.add(head);

      // 发型
      var hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair);
      hairTop.position.set(0, 1.55, -0.01);
      bodyPivot.add(hairTop);
      var hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.11), matHair);
      hairBack.position.set(0, 1.50, -0.10);
      bodyPivot.add(hairBack);

      // 双眼（朝 +Z 方向为角色正面）
      var eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), matHair);
      eyeL.position.set(-0.048, 1.54, 0.132);
      var eyeR = eyeL.clone();
      eyeR.position.x = 0.048;
      bodyPivot.add(eyeL, eyeR);

      // 左右手臂（带枢轴以便摆臂）
      function makeArm(sideSign) {
        var pivot = new THREE.Group();
        pivot.position.set(sideSign * 0.26, 1.30, 0);
        var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.050, 0.46, 10), matWhite);
        sleeve.position.set(0, -0.22, 0);
        var cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.050, 0.07, 10), matNavy);
        cuff.position.set(0, -0.44, 0);
        var hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), matSkin);
        hand.position.set(0, -0.50, 0);
        pivot.add(sleeve, cuff, hand);
        return pivot;
      }
      var leftArm = makeArm(-1);
      var rightArm = makeArm(1);
      bodyPivot.add(leftArm, rightArm);

      // 左右腿（藏青校裤 + 白色运动鞋）
      function makeLeg(sideSign) {
        var pivot = new THREE.Group();
        pivot.position.set(sideSign * 0.11, 0.79, 0);
        var pant = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.68, 10), matNavy);
        pant.position.set(0, -0.34, 0);
        var shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.22), matShoe);
        shoe.position.set(0, -0.73, 0.045);
        pivot.add(pant, shoe);
        return pivot;
      }
      var leftLeg = makeLeg(-1);
      var rightLeg = makeLeg(1);
      bodyPivot.add(leftLeg, rightLeg);

      // 脚下柔和光环（方便在 500 亩大校园中快速定位小人）
      var ringGeo = new THREE.RingGeometry(0.32, 0.44, 28);
      ringGeo.rotateX(-Math.PI / 2);
      var ringMat = new THREE.MeshBasicMaterial({ color: 0xe7b861, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
      var ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.03;
      group.add(ring);

      group.traverse(function (o) {
        if (o.isMesh && o !== ring) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });

      group.visible = false;
      scene.add(group);
      return {
        group: group,
        bodyPivot: bodyPivot,
        leftArm: leftArm,
        rightArm: rightArm,
        leftLeg: leftLeg,
        rightLeg: rightLeg,
        ring: ring
      };
    }

    var avatar = createStudentAvatar();
    var walkState = {
      active: false,
      firstPerson: false,
      pos: new THREE.Vector3(0, 0.16, 98.0),
      yaw: Math.PI, // 面朝正北（-Z 方向，正对汉白玉拱桥与钟楼中轴大道）
      vy: 0,
      onGround: true,
      stridePhase: 0,
      savedCamPos: null,
      savedTarget: null
    };

    var WALK_TELEPORT_POINTS = {
      gate:       { x: 0,     z: 102.0, yaw: Math.PI },
      bridge:     { x: 0,     z: 88.0,  yaw: Math.PI },
      landmark:   { x: 0,     z: 24.0,  yaw: Math.PI },
      lake:       { x: 0,     z: -95.0, yaw: Math.PI },
      boguan:     { x: -76.0, z: 90.0,  yaw: Math.PI },
      zhixin:     { x: 76.0,  z: 90.0,  yaw: Math.PI },
      cafeteria:  { x: -168.0, z: -66.0, yaw: Math.PI },
      gym:        { x: -258.0, z: 96.0,  yaw: Math.PI },
      flowers:    { x: -120.0, z: 117.8, yaw: -Math.PI * 0.5 },
      stadium:    { x: 132.8, z: 32.3,  yaw: -Math.PI * 0.5 }, // 正对东操场看台混凝土楼梯与三色阶梯！
      grandstand: { x: 132.8, z: 32.3,  yaw: -Math.PI * 0.5 }
    };

    // 真实 3D 网格地形射线检测（支持直接走上东操场三色看台、主席台钢梯、汉白玉拱桥、阳光体育馆18级大台阶、思源餐厅斜梯！）
    var walkRaycaster = new THREE.Raycaster();
    var downVec = new THREE.Vector3(0, -1, 0);
    var rayOrigin = new THREE.Vector3();
    var wallDir = new THREE.Vector3();
    var hitNormalMat = new THREE.Matrix3();
    var hitWorldNormal = new THREE.Vector3();

    function getHitWorldNormalY(hit) {
      if (!hit || !hit.face) return 1.0;
      hitNormalMat.getNormalMatrix(hit.object.matrixWorld);
      hitWorldNormal.copy(hit.face.normal).applyMatrix3(hitNormalMat).normalize();
      return Math.abs(hitWorldNormal.y);
    }

    function getNearbyColliders(x, z, pad) {
      var res = [];
      for (var i = 0; i < collidableEntries.length; i++) {
        var b = collidableEntries[i].box;
        if (x >= b.min.x - pad && x <= b.max.x + pad && z >= b.min.z - pad && z <= b.max.z + pad) {
          res.push(collidableEntries[i].mesh);
        }
      }
      return res;
    }

    function isInsideDeepWater(x, z) {
      // 1. 钟楼 190m 生态人工湖（不允许小人掉进湖底）
      var dxL = x / 91.0;
      var dzL = (z + 125.0) / 21.5;
      if (dxL * dxL + dzL * dzL < 0.94) return true;
      // 2. 中心半月池（桥面中央 |x| <= 3.1 允许走上拱桥，左右池水区阻挡）
      if (Math.abs(x) > 3.1 && z <= 84.5 && z >= 70.6) {
        var dxP = x / 18.6;
        var dzP = (84.8 - z) / 13.8;
        if (dzP > 0 && dxP * dxP + dzP * dzP < 0.96) return true;
      }
      return false;
    }

    function getCampusGroundHeight(x, z, refY) {
      var curY = (typeof refY === 'number') ? refY : 0.16;
      var bestY = 0.16;

      // 拱桥中心曲面保底高度，确保跨桥步履极其顺滑
      if (Math.abs(x) <= 3.1 && z >= 69.0 && z <= 86.0) {
        var t = Math.max(0, Math.min(1, (z - 69.3) / 16.4));
        bestY = Math.max(bestY, 0.26 + Math.sin(t * Math.PI) * 2.28);
      }

      if (collidableEntries.length > 0) {
        var nearby = getNearbyColliders(x, z, 0.35);
        if (nearby.length > 0) {
          var maxStepUp = 0.95; // 允许平滑跨上 0.29m 混凝土楼梯、0.58m 看台台阶与 0.25m 体育馆台阶，但绝不瞬移到屋顶！
          rayOrigin.set(x, curY + maxStepUp, z);
          walkRaycaster.set(rayOrigin, downVec);
          walkRaycaster.near = 0.02;
          walkRaycaster.far = curY + 14.0;
          var hits = walkRaycaster.intersectObjects(nearby, false);
          for (var i = 0; i < hits.length; i++) {
            var hy = hits[i].point.y;
            if (hy <= curY + maxStepUp && hy >= bestY) {
              // 只踩在近似水平的可站立顶面（过滤纯竖直墙面擦边）
              if (getHitWorldNormalY(hits[i]) > 0.45) {
                bestY = hy;
                break;
              }
            }
          }
        }
      }
      return bestY;
    }

    function isBlockedHorizontally(fromX, fromZ, toX, toZ, curY) {
      if (toX < -348 || toX > 302 || toZ < -152 || toZ > 136) return true;
      if (isInsideDeepWater(toX, toZ)) return true;

      var dx = toX - fromX;
      var dz = toZ - fromZ;
      var dist = Math.hypot(dx, dz);
      if (dist < 1e-5) return false;

      var nearby = getNearbyColliders(toX, toZ, 1.2);
      if (nearby.length === 0) return false;

      wallDir.set(dx / dist, 0, dz / dist);
      var checkDist = dist + 0.44; // 小人身体碰撞半径 0.44m
      // 仅检测腰部以上（curY + 0.96 与 curY + 1.48），让脚部 <= 0.92m 的台阶/看台可顺畅登上去，同时彻底阻挡建筑墙体与看台背墙穿模！
      var probeHeights = [curY + 0.98, curY + 1.48];
      for (var p = 0; p < probeHeights.length; p++) {
        rayOrigin.set(fromX, probeHeights[p], fromZ);
        walkRaycaster.set(rayOrigin, wallDir);
        walkRaycaster.near = 0.02;
        walkRaycaster.far = checkDist;
        var hits = walkRaycaster.intersectObjects(nearby, false);
        for (var h = 0; h < hits.length; h++) {
          if (getHitWorldNormalY(hits[h]) < 0.55) {
            return true;
          }
        }
      }
      return false;
    }

    var btnWalkMode = document.getElementById('btn-walk-mode');
    var walkHud = document.getElementById('walk-hud');
    var walkViewBadge = document.getElementById('walk-view-badge');
    var btnWalkGrandstand = document.getElementById('btn-walk-grandstand');
    var btnWalkPov = document.getElementById('btn-walk-pov');
    var btnWalkExit = document.getElementById('btn-walk-exit');
    var touchWalkPad = document.getElementById('touch-walk-pad');

    function placeWalkCameraImmediate() {
      var headY = walkState.pos.y + 1.56;
      if (walkState.firstPerson) {
        controls.minDistance = 0.05;
        controls.maxDistance = 0.25;
        controls.maxPolarAngle = Math.PI * 0.85;
        controls.target.set(
          walkState.pos.x + Math.sin(walkState.yaw) * 0.15,
          headY,
          walkState.pos.z + Math.cos(walkState.yaw) * 0.15
        );
        camera.position.set(walkState.pos.x, headY, walkState.pos.z);
        avatar.group.visible = false;
      } else {
        controls.minDistance = 3.2;
        controls.maxDistance = 26.0;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.target.set(walkState.pos.x, walkState.pos.y + 1.45, walkState.pos.z);
        camera.position.set(
          walkState.pos.x - Math.sin(walkState.yaw) * 7.5,
          walkState.pos.y + 3.6,
          walkState.pos.z - Math.cos(walkState.yaw) * 7.5
        );
        avatar.group.visible = true;
      }
      controls.update();
    }

    function setWalkMode(enabled) {
      if (walkState.active === enabled) return;
      walkState.active = enabled;
      cameraAnim = null;

      if (enabled) {
        walkState.savedCamPos = camera.position.clone();
        walkState.savedTarget = controls.target.clone();
        controls.autoRotate = false;
        btnAuto.classList.remove('active');
        infoPanel.classList.add('hidden');
        walkState.pos.y = getCampusGroundHeight(walkState.pos.x, walkState.pos.z, walkState.pos.y);
        walkState.vy = 0;
        walkState.onGround = true;
        avatar.group.position.copy(walkState.pos);
        avatar.group.rotation.y = walkState.yaw;
        avatar.group.visible = !walkState.firstPerson;
        placeWalkCameraImmediate();
        btnWalkMode.classList.add('walk-active');
        btnWalkMode.textContent = '🚶 漫步中 (ESC退出)';
        walkHud.classList.remove('hidden');
        if (touchWalkPad) touchWalkPad.classList.remove('hidden');
        walkViewBadge.textContent = walkState.firstPerson ? '👁️ 第一人称漫步' : '🚶 第三人称漫步';
        showToast('🚶 已开启真实物理碰撞漫步！可直接登东操场三色看台、跨汉白玉拱桥、爬体育馆大台阶，建筑墙体零穿模！', 4800);
      } else {
        avatar.group.visible = false;
        controls.minDistance = 8;
        controls.maxDistance = 760;
        controls.maxPolarAngle = Math.PI / 2 - 0.02;
        btnWalkMode.classList.remove('walk-active');
        btnWalkMode.textContent = '🚶 小人走动';
        walkHud.classList.add('hidden');
        if (touchWalkPad) touchWalkPad.classList.add('hidden');
        if (walkState.savedCamPos && walkState.savedTarget) {
          flyTo(walkState.savedCamPos, walkState.savedTarget, 850);
        }
      }
    }

    function toggleWalkPOV() {
      if (!walkState.active) return;
      walkState.firstPerson = !walkState.firstPerson;
      walkViewBadge.textContent = walkState.firstPerson ? '👁️ 第一人称漫步' : '🚶 第三人称漫步';
      placeWalkCameraImmediate();
      showToast(walkState.firstPerson ? '👁️ 已切换至第一人称校园实景视角' : '🚶 已切换至第三人称跟随视角', 2200);
    }

    function teleportStudentTo(key) {
      var pt = WALK_TELEPORT_POINTS[key];
      if (!pt) return;
      walkState.pos.set(pt.x, getCampusGroundHeight(pt.x, pt.z, 0.2), pt.z);
      walkState.yaw = pt.yaw;
      walkState.vy = 0;
      walkState.onGround = true;
      avatar.group.position.copy(walkState.pos);
      avatar.group.rotation.y = walkState.yaw;
      placeWalkCameraImmediate();
    }

    if (btnWalkMode) {
      btnWalkMode.addEventListener('click', function () {
        setWalkMode(!walkState.active);
      });
    }
    if (btnWalkGrandstand) {
      btnWalkGrandstand.addEventListener('click', function () {
        teleportStudentTo('grandstand');
        showToast('🏟️ 已来到东操场看台台阶前！按 W 即可沿着楼梯一步步登上三色看台与主席台！', 3600);
      });
    }
    if (btnWalkPov) {
      btnWalkPov.addEventListener('click', toggleWalkPOV);
    }
    if (btnWalkExit) {
      btnWalkExit.addEventListener('click', function () {
        setWalkMode(false);
      });
    }
    // 手机端虚拟按键绑定
    if (touchWalkPad) {
      touchWalkPad.querySelectorAll('.touch-key').forEach(function (tk) {
        var code = tk.getAttribute('data-key');
        tk.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          keys[code] = true;
          if (code === 'Space' && walkState.active && walkState.onGround) {
            walkState.vy = 6.6;
            walkState.onGround = false;
          }
        });
        var release = function () { keys[code] = false; };
        tk.addEventListener('pointerup', release);
        tk.addEventListener('pointercancel', release);
        tk.addEventListener('pointerleave', release);
      });
    }

    // 11b. WASD + Q/E 键盘自由漫游飞行 / 小人自由走动
    var keys = {};
    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (walkState.active) {
        if (e.code === 'KeyV') {
          toggleWalkPOV();
        } else if (e.code === 'Escape') {
          setWalkMode(false);
        } else if (e.code === 'Space' && walkState.onGround) {
          e.preventDefault();
          walkState.vy = 6.6;
          walkState.onGround = false;
        }
      }
    });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });

    var moveForward = new THREE.Vector3();
    var moveRight = new THREE.Vector3();
    var moveDelta = new THREE.Vector3();
    var prevTargetPos = new THREE.Vector3();

    function updateWalkAvatar(dt) {
      var running = !!(keys['ShiftLeft'] || keys['ShiftRight']);
      var speed = running ? 15.5 : 6.8;

      camera.getWorldDirection(moveForward);
      moveForward.y = 0;
      if (moveForward.lengthSq() > 0.0001) moveForward.normalize();
      moveRight.crossVectors(moveForward, camera.up).normalize();

      moveDelta.set(0, 0, 0);
      if (keys['KeyW'] || keys['ArrowUp']) moveDelta.add(moveForward);
      if (keys['KeyS'] || keys['ArrowDown']) moveDelta.sub(moveForward);
      if (keys['KeyD'] || keys['ArrowRight']) moveDelta.add(moveRight);
      if (keys['KeyA'] || keys['ArrowLeft']) moveDelta.sub(moveRight);

      var isMoving = moveDelta.lengthSq() > 0.0001;
      var oldX = walkState.pos.x;
      var oldY = walkState.pos.y;
      var oldZ = walkState.pos.z;

      if (isMoving) {
        moveDelta.normalize();
        var tryX = walkState.pos.x + moveDelta.x * speed * dt;
        var tryZ = walkState.pos.z + moveDelta.z * speed * dt;

        // 真实 3D 墙体碰撞 + 沿墙平滑滑动（支持走上所有看台与台阶，同时绝不穿模进建筑墙内！）
        if (!isBlockedHorizontally(oldX, oldZ, tryX, tryZ, oldY)) {
          walkState.pos.x = tryX;
          walkState.pos.z = tryZ;
        } else if (!isBlockedHorizontally(oldX, oldZ, tryX, oldZ, oldY)) {
          walkState.pos.x = tryX;
        } else if (!isBlockedHorizontally(oldX, oldZ, oldX, tryZ, oldY)) {
          walkState.pos.z = tryZ;
        }

        var targetYaw = Math.atan2(moveDelta.x, moveDelta.z);
        var diff = targetYaw - walkState.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        walkState.yaw += diff * Math.min(1, dt * 12);
      }

      // 重力与真实 3D 网格台阶/看台/拱桥平滑高度跟随
      var groundY = getCampusGroundHeight(walkState.pos.x, walkState.pos.z, walkState.pos.y);
      if (!walkState.onGround) {
        walkState.vy -= 18.5 * dt;
        walkState.pos.y += walkState.vy * dt;
        if (walkState.pos.y <= groundY) {
          walkState.pos.y = groundY;
          walkState.vy = 0;
          walkState.onGround = true;
        }
      } else if (walkState.pos.y - groundY > 0.72) {
        // 从高处（如看台边缘）走下时自然下落，而非瞬间吸附
        walkState.onGround = false;
        walkState.vy = 0;
      } else {
        walkState.pos.y += (groundY - walkState.pos.y) * Math.min(1, dt * 18);
      }

      // 步态动画（摆臂 + 迈腿 + 微幅起伏）
      if (isMoving && walkState.onGround) {
        walkState.stridePhase += dt * (running ? 14.5 : 9.2);
        var amp = running ? 0.82 : 0.56;
        var s = Math.sin(walkState.stridePhase);
        avatar.leftLeg.rotation.x = s * amp;
        avatar.rightLeg.rotation.x = -s * amp;
        avatar.leftArm.rotation.x = -s * amp * 0.85;
        avatar.rightArm.rotation.x = s * amp * 0.85;
        avatar.bodyPivot.position.y = Math.abs(Math.cos(walkState.stridePhase)) * (running ? 0.08 : 0.045);
      } else if (!walkState.onGround) {
        avatar.leftLeg.rotation.x = 0.35;
        avatar.rightLeg.rotation.x = -0.28;
        avatar.leftArm.rotation.x = -0.65;
        avatar.rightArm.rotation.x = -0.65;
        avatar.bodyPivot.position.y = 0;
      } else {
        var damp = Math.min(1, dt * 10);
        avatar.leftLeg.rotation.x *= (1 - damp);
        avatar.rightLeg.rotation.x *= (1 - damp);
        avatar.leftArm.rotation.x *= (1 - damp);
        avatar.rightArm.rotation.x *= (1 - damp);
        avatar.bodyPivot.position.y *= (1 - damp);
      }

      avatar.group.position.copy(walkState.pos);
      avatar.group.rotation.y = walkState.yaw;

      // 镜头平滑跟随小人位移，同时保留鼠标自由 360° 环视与滚轮缩放
      var dx = walkState.pos.x - oldX;
      var dy = walkState.pos.y - oldY;
      var dz = walkState.pos.z - oldZ;
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
      controls.target.x += dx;
      controls.target.y += dy;
      controls.target.z += dz;

      if (walkState.firstPerson) {
        var eyeY = walkState.pos.y + 1.56;
        prevTargetPos.copy(controls.target).sub(camera.position);
        camera.position.set(walkState.pos.x, eyeY, walkState.pos.z);
        controls.target.copy(camera.position).add(prevTargetPos);
      } else {
        var desiredTy = walkState.pos.y + 1.45;
        controls.target.x += (walkState.pos.x - controls.target.x) * Math.min(1, dt * 10);
        controls.target.y += (desiredTy - controls.target.y) * Math.min(1, dt * 10);
        controls.target.z += (walkState.pos.z - controls.target.z) * Math.min(1, dt * 10);
      }
    }

    function handleKeyboardFlight(dt) {
      if (walkState.active) {
        updateWalkAvatar(dt);
        return;
      }
      var speed = 42 * dt;
      var moved = false;
      moveDelta.set(0, 0, 0);

      camera.getWorldDirection(moveForward);
      moveForward.y = 0;
      if (moveForward.lengthSq() > 0.0001) moveForward.normalize();
      moveRight.crossVectors(moveForward, camera.up).normalize();

      if (keys['KeyW'] || keys['ArrowUp']) { moveDelta.addScaledVector(moveForward, speed); moved = true; }
      if (keys['KeyS'] || keys['ArrowDown']) { moveDelta.addScaledVector(moveForward, -speed); moved = true; }
      if (keys['KeyD'] || keys['ArrowRight']) { moveDelta.addScaledVector(moveRight, speed); moved = true; }
      if (keys['KeyA'] || keys['ArrowLeft']) { moveDelta.addScaledVector(moveRight, -speed); moved = true; }
      if (keys['KeyE'] || keys['Space']) { moveDelta.y += speed * 0.65; moved = true; }
      if (keys['KeyQ'] || keys['ShiftLeft'] || keys['ShiftRight']) { moveDelta.y -= speed * 0.65; moved = true; }

      if (moved) {
        cameraAnim = null;
        if (camera.position.y + moveDelta.y < 1.8) moveDelta.y = 1.8 - camera.position.y;
        camera.position.add(moveDelta);
        controls.target.add(moveDelta);
      }
    }

    // 12. 绑定 UI 事件
    var camBtns = document.querySelectorAll('#camera-presets .cam-btn');
    camBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var presetKey = btn.getAttribute('data-preset');
        var preset = CAMERA_PRESETS[presetKey];
        if (!preset) return;
        camBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');

        if (walkState.active) {
          if (presetKey === 'overview') {
            walkState.savedCamPos = preset.pos.clone();
            walkState.savedTarget = preset.target.clone();
            setWalkMode(false);
            return;
          }
          if (WALK_TELEPORT_POINTS[presetKey]) {
            teleportStudentTo(presetKey);
            showToast('🚶 小人已瞬移至：' + btn.textContent.trim(), 2200);
            return;
          }
        }

        flyTo(preset.pos, preset.target, 1150);

        var matched = campus ? campus.buildingsMeta.find(function (m) { return m.id === presetKey; }) : null;
        if (matched && presetKey !== 'overview') {
          selectBuilding(matched);
        } else if (presetKey === 'overview') {
          infoPanel.classList.add('hidden');
        }
      });
    });

    var timeBtns = document.querySelectorAll('#time-controls .tool-btn');
    timeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tk = btn.getAttribute('data-time');
        timeBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        applyTimePreset(tk);
      });
    });

    var seasonBtns = document.querySelectorAll('#season-controls .tool-btn');
    var weatherBtns = document.querySelectorAll('#weather-controls .tool-btn');

    function syncWeatherButtons() {
      weatherBtns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-weather') === currentWeatherKey);
      });
    }

    seasonBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sk = btn.getAttribute('data-season');
        currentSeasonKey = sk;
        seasonBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        // 切到冬季时自动开启漫天飞雪（用户仍可点“☀️ 晴”切雪后初霁！）
        if (sk === 'winter' && currentWeatherKey === 'clear') {
          currentWeatherKey = 'snow';
          syncWeatherButtons();
        } else if (sk !== 'winter' && currentWeatherKey === 'snow') {
          currentWeatherKey = 'clear';
          syncWeatherButtons();
        }
        applyEnvironmentState();
        var sMsg = {
          spring: '🌸 已切换至春季：嫩绿枝叶 + 满墙粉红蔷薇花瓣随风飘落',
          summer: '🌿 已切换至夏季：浓绿林荫 + 碧波人工湖与清凉喷泉',
          autumn: '🍂 已切换至秋季：满校金黄法桐与垂柳 + 漫天秋叶纷飞',
          winter: '⛄ 已切换至冬季：红砖白雪屋顶与银装素裹的滏运校园！'
        };
        showToast(sMsg[sk] || '', 3000);
      });
    });

    weatherBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wk = btn.getAttribute('data-weather');
        currentWeatherKey = wk;
        syncWeatherButtons();
        applyEnvironmentState();
        var wMsg = {
          clear: '☀️ 已切换为晴朗天气',
          rain: '🌧️ 已开启下雨效果：斜织雨丝 + 湖面雨点涟漪 + 雨后湿润反光地面！',
          snow: '❄️ 已开启下雪效果：漫天 3D 飞雪 + 屋顶与地面渐起白雪！'
        };
        showToast(wMsg[wk] || '', 3200);
      });
    });

    var btnLabels = document.getElementById('btn-labels');
    btnLabels.addEventListener('click', function () {
      showLabels = !showLabels;
      btnLabels.classList.toggle('active', showLabels);
    });

    var btnAuto = document.getElementById('btn-autorotate');
    btnAuto.addEventListener('click', function () {
      controls.autoRotate = !controls.autoRotate;
      btnAuto.classList.toggle('active', controls.autoRotate);
    });

    var helpModal = document.getElementById('help-modal');
    var btnHelp = document.getElementById('btn-help');
    btnHelp.addEventListener('click', function () {
      helpModal.classList.toggle('hidden');
      btnHelp.classList.toggle('active', !helpModal.classList.contains('hidden'));
    });
    document.getElementById('btn-close-help').addEventListener('click', function () {
      helpModal.classList.add('hidden');
      btnHelp.classList.remove('active');
    });

    var toastEl = document.getElementById('toast');
    var toastTimer = null;
    function showToast(msg, ms) {
      toastEl.textContent = msg;
      toastEl.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.classList.add('hidden');
      }, ms || 3200);
    }

    function downloadBlob(blob, filename) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
    }

    document.getElementById('btn-export-glb').addEventListener('click', function () {
      if (!THREE.GLTFExporter) {
        showToast('⚠️ GLB 导出器未加载，请检查网络后刷新页面。');
        return;
      }
      showToast('📦 正在打包导出河北滏运中学高写实 3D 模型 (.glb)...', 6000);
      setTimeout(function () {
        var exporter = new THREE.GLTFExporter();
        exporter.parse(
          campus.root,
          function (result) {
            if (result instanceof ArrayBuffer) {
              downloadBlob(new Blob([result], { type: 'model/gltf-binary' }), '河北滏运中学_3D高写实校园模型.glb');
              showToast('✅ 已导出 河北滏运中学_3D高写实校园模型.glb（支持 Blender / SketchUp / C4D / Unity）', 4800);
            } else {
              downloadBlob(new Blob([JSON.stringify(result)], { type: 'application/json' }), '河北滏运中学_3D高写实校园模型.gltf');
              showToast('✅ 已导出 河北滏运中学_3D高写实校园模型.gltf', 4000);
            }
          },
          function (err) {
            console.error('GLB Export Error:', err);
            showToast('❌ GLB 导出失败，请查看控制台日志。');
          },
          { binary: true, onlyVisible: true }
        );
      }, 60);
    });

    document.getElementById('btn-export-obj').addEventListener('click', function () {
      if (!THREE.OBJExporter) {
        showToast('⚠️ OBJ 导出器未加载，请检查网络后刷新页面。');
        return;
      }
      showToast('📐 正在生成 OBJ 3D 网格模型...', 5000);
      setTimeout(function () {
        try {
          var exporter = new THREE.OBJExporter();
          var objText = exporter.parse(campus.root);
          downloadBlob(new Blob([objText], { type: 'text/plain;charset=utf-8' }), '河北滏运中学_3D高写实校园模型.obj');
          showToast('✅ 已导出 河北滏运中学_3D高写实校园模型.obj', 4200);
        } catch (err) {
          console.error('OBJ Export Error:', err);
          showToast('❌ OBJ 导出失败，请尝试导出 GLB 格式。');
        }
      }, 60);
    });

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // 等待异步 GLB 模型加载完毕后再调用 finishStartupWithCampus 隐藏加载遮罩
    var clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      var dt = Math.min(clock.getDelta(), 0.05);
      var elapsed = clock.getElapsedTime();

      if (cameraAnim) {
        var progress = Math.min((performance.now() - cameraAnim.startTime) / cameraAnim.duration, 1.0);
        var e = easeInOutCubic(progress);
        camera.position.lerpVectors(cameraAnim.fromPos, cameraAnim.toPos, e);
        controls.target.lerpVectors(cameraAnim.fromTarget, cameraAnim.toTarget, e);
        if (progress >= 1.0) cameraAnim = null;
      }

      handleKeyboardFlight(dt);
      controls.update();
      if (cloudLayer) cloudLayer.update(dt);
      if (campus && campus.update) campus.update(elapsed, dt);
      renderer.render(scene, camera);
      updateLabels();
    }

    startLoadingCampusModel();
    animate();
  }

  global.initFuyunCampusApp = initFuyunCampusApp;
})(window);
