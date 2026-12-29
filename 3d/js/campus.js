/**
 * 河北滏运中学（冀州滏运中学）高写实外部建筑 3D 建模引擎 v2
 * 核心升级：
 * 1. 内置 BoxBatcher 世界坐标等比 UV 几何合批器：每栋建筑均具备真实 3D 凹陷门窗、窗台挑板、
 *    竖向砖柱、窗框格栅、屋顶女儿墙与镂空花窗，砖纹零拉伸、阴影锐利、兼容 GLB/OBJ 无损导出。
 * 2. 严格对照 7 张实拍图 + 联网检索实拍资料还原：正南校门（冀州滏运中学）、双半月池、
 *    汉白玉拱桥与知新楼、三重门喷泉雕塑、孔子像与39米钟楼、博观楼斜拉玻璃雨棚、
 *    第一餐厅9根红砖扶壁柱与三角支架树苗、阳光体育馆巨型挑檐与大台阶、百米校园花道与高层公寓。
 */
(function (global) {
  'use strict';

  // ===========================================================================
  // 世界坐标等比 UV 几何合批器（把成百上千个 3D 砖柱/窗框/线脚合批为单次渲染网格）
  // ===========================================================================
  function createBoxBatcher(uvScale) {
    var scale = uvScale || 5.5;
    var buckets = {};

    function add(matKey, w, h, d, x, y, z, rx, ry, rz) {
      if (!buckets[matKey]) buckets[matKey] = [];
      buckets[matKey].push({
        w: w, h: h, d: d,
        x: x || 0, y: y || 0, z: z || 0,
        rx: rx || 0, ry: ry || 0, rz: rz || 0
      });
    }

    function buildInto(parent, materialsMap, castShadow, receiveShadow) {
      var euler = new THREE.Euler();
      var quat = new THREE.Quaternion();
      var pos = new THREE.Vector3();
      var scl = new THREE.Vector3(1, 1, 1);
      var mat4 = new THREE.Matrix4();
      var normalMat = new THREE.Matrix3();
      var tmpV = new THREE.Vector3();
      var tmpN = new THREE.Vector3();

      Object.keys(buckets).forEach(function (key) {
        var list = buckets[key];
        var mat = materialsMap[key];
        if (!mat || !list.length) return;

        var totalVerts = list.length * 24;
        var totalIndices = list.length * 36;
        var positions = new Float32Array(totalVerts * 3);
        var normals = new Float32Array(totalVerts * 3);
        var uvs = new Float32Array(totalVerts * 2);
        var indices = (totalVerts > 65535) ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

        var vOff = 0;
        var iOff = 0;

        for (var b = 0; b < list.length; b++) {
          var item = list[b];
          var boxGeo = new THREE.BoxGeometry(item.w, item.h, item.d);
          var bp = boxGeo.attributes.position;
          var bn = boxGeo.attributes.normal;
          var bi = boxGeo.index;

          euler.set(item.rx, item.ry, item.rz);
          quat.setFromEuler(euler);
          pos.set(item.x, item.y, item.z);
          mat4.compose(pos, quat, scl);
          normalMat.getNormalMatrix(mat4);

          var baseVert = vOff;
          for (var v = 0; v < 24; v++) {
            var lx = bp.getX(v), ly = bp.getY(v), lz = bp.getZ(v);
            var nx = bn.getX(v), ny = bn.getY(v), nz = bn.getZ(v);

            // 世界比例 UV（按面朝向使用真实米制坐标，彻底消除红砖与石材拉伸）
            var u = 0, vv = 0;
            if (Math.abs(ny) > 0.5) {
              u = (lx + item.x) / scale;
              vv = (lz + item.z) / scale;
            } else if (Math.abs(nx) > 0.5) {
              u = (lz + item.z) / scale;
              vv = (ly + item.y) / scale;
            } else {
              u = (lx + item.x) / scale;
              vv = (ly + item.y) / scale;
            }

            tmpV.set(lx, ly, lz).applyMatrix4(mat4);
            tmpN.set(nx, ny, nz).applyMatrix3(normalMat).normalize();

            positions[vOff * 3] = tmpV.x;
            positions[vOff * 3 + 1] = tmpV.y;
            positions[vOff * 3 + 2] = tmpV.z;
            normals[vOff * 3] = tmpN.x;
            normals[vOff * 3 + 1] = tmpN.y;
            normals[vOff * 3 + 2] = tmpN.z;
            uvs[vOff * 2] = u;
            uvs[vOff * 2 + 1] = vv;
            vOff++;
          }

          for (var k = 0; k < 36; k++) {
            indices[iOff++] = bi.getX(k) + baseVert;
          }
          boxGeo.dispose();
        }

        var merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        merged.setIndex(new THREE.BufferAttribute(indices, 1));
        merged.computeBoundingSphere();

        var mesh = new THREE.Mesh(merged, mat);
        mesh.name = 'Batch_' + key;
        mesh.castShadow = (castShadow !== false);
        mesh.receiveShadow = (receiveShadow !== false);
        parent.add(mesh);
      });
    }

    return { add: add, buildInto: buildInto };
  }

  function buildFuyunCampus(scene) {
    var root = new THREE.Group();
    root.name = 'Hebei_Fuyun_High_School_Campus_V2';
    scene.add(root);

    var T = global.FuyunTextures;
    var brickTex = T.createRedBrickTextures();
    var sandTex = T.createSandstoneTextures();
    var marbleTex = T.createMarbleTextures();
    var latticeMap = T.createLatticeGrilleTexture();
    var glassTex = T.createArchGlassTexture();
    var solarMap = T.createSolarPanelTexture();
    var plazaMap = T.createPlazaTileTexture();
    var centerSquareMap = T.createCentralSquarePatternTexture();
    var grassGridMap = T.createGrassGridPaverTexture();
    var asphaltMap = T.createAsphaltTexture();
    var grassMap = T.createGrassTexture();
    var yellowGridMap = T.createYellowGridTexture();
    var stadiumMap = T.createStadiumTexture();
    var bballMap = T.createBasketballCourtTexture();
    var clockDialMap = T.createClockDialTexture();

    // 共享高写实 PBR 材质库（全部响应 HDR 天空环境反射）
    var mats = {
      brick: new THREE.MeshStandardMaterial({
        map: brickTex.map,
        bumpMap: brickTex.bumpMap,
        bumpScale: 0.11,
        roughnessMap: brickTex.roughnessMap,
        roughness: 0.86,
        metalness: 0.03
      }),
      brickDark: new THREE.MeshStandardMaterial({
        map: brickTex.map,
        bumpMap: brickTex.bumpMap,
        bumpScale: 0.1,
        color: 0xd9b6ad,
        roughness: 0.88,
        metalness: 0.04
      }),
      sandstone: new THREE.MeshStandardMaterial({
        map: sandTex.map,
        bumpMap: sandTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.76,
        metalness: 0.04
      }),
      concreteLight: new THREE.MeshStandardMaterial({
        color: 0xe7e1d6,
        roughness: 0.74,
        metalness: 0.04
      }),
      concreteGrey: new THREE.MeshStandardMaterial({
        color: 0xb5b3ae,
        roughness: 0.82,
        metalness: 0.06
      }),
      roofDeck: new THREE.MeshStandardMaterial({
        color: 0x767b82,
        roughness: 0.9,
        metalness: 0.06
      }),
      roofDark: new THREE.MeshStandardMaterial({
        color: 0x4c525b,
        roughness: 0.54,
        metalness: 0.34
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: 0x2c333b,
        roughness: 0.34,
        metalness: 0.68
      }),
      sculptureSteel: new THREE.MeshStandardMaterial({
        color: 0x525b66,
        roughness: 0.24,
        metalness: 0.78
      }),
      silverMetal: new THREE.MeshStandardMaterial({
        color: 0xd2dae2,
        roughness: 0.24,
        metalness: 0.82
      }),
      glass: new THREE.MeshStandardMaterial({
        map: glassTex.map,
        emissive: new THREE.Color(0xffd284),
        emissiveMap: glassTex.emissiveMap,
        emissiveIntensity: 0.0,
        roughness: 0.08,
        metalness: 0.62,
        envMapIntensity: 1.45
      }),
      glassDark: new THREE.MeshStandardMaterial({
        color: 0x1b2d3e,
        emissive: new THREE.Color(0xffd080),
        emissiveIntensity: 0.0,
        roughness: 0.1,
        metalness: 0.58,
        envMapIntensity: 1.35
      }),
      glassCanopy: new THREE.MeshStandardMaterial({
        color: 0xaad4ec,
        transparent: true,
        opacity: 0.48,
        roughness: 0.08,
        metalness: 0.35,
        envMapIntensity: 1.5,
        side: THREE.DoubleSide
      }),
      lattice: new THREE.MeshStandardMaterial({
        map: latticeMap,
        roughness: 0.72,
        metalness: 0.08
      }),
      solar: new THREE.MeshStandardMaterial({
        map: solarMap,
        roughness: 0.18,
        metalness: 0.65,
        envMapIntensity: 1.35
      }),
      marble: new THREE.MeshStandardMaterial({
        map: marbleTex.map,
        bumpMap: marbleTex.bumpMap,
        bumpScale: 0.04,
        roughness: 0.52,
        metalness: 0.05
      }),
      blackGranite: new THREE.MeshStandardMaterial({
        color: 0x1a1e24,
        roughness: 0.16,
        metalness: 0.45,
        envMapIntensity: 1.25
      }),
      waterPond: new THREE.MeshStandardMaterial({
        color: 0x3b633c,
        roughness: 0.06,
        metalness: 0.42,
        envMapIntensity: 1.55,
        transparent: true,
        opacity: 0.92
      }),
      waterDarkPool: new THREE.MeshStandardMaterial({
        color: 0x1c2f3b,
        roughness: 0.05,
        metalness: 0.55,
        envMapIntensity: 1.6,
        transparent: true,
        opacity: 0.9
      }),
      lakeWater: new THREE.MeshStandardMaterial({
        color: 0x3c799e,
        roughness: 0.1,
        metalness: 0.45,
        envMapIntensity: 1.4,
        transparent: true,
        opacity: 0.92
      }),
      grass: new THREE.MeshStandardMaterial({
        map: grassMap,
        roughness: 0.96,
        metalness: 0.0
      }),
      grassDeep: new THREE.MeshStandardMaterial({
        map: grassMap,
        color: 0xc2d4b8,
        roughness: 0.96,
        metalness: 0.0
      }),
      plaza: new THREE.MeshStandardMaterial({
        map: plazaMap,
        roughness: 0.84,
        metalness: 0.04
      }),
      asphalt: new THREE.MeshStandardMaterial({
        map: asphaltMap,
        roughness: 0.92,
        metalness: 0.04
      }),
      sidewalk: new THREE.MeshStandardMaterial({
        color: 0xd6d2ca,
        roughness: 0.86,
        metalness: 0.03
      }),
      dormYellow: new THREE.MeshStandardMaterial({
        color: 0xdfba83,
        roughness: 0.78,
        metalness: 0.03
      }),
      dormSalmon: new THREE.MeshStandardMaterial({
        color: 0xc97b62,
        roughness: 0.8,
        metalness: 0.03
      }),
      redAccent: new THREE.MeshStandardMaterial({
        color: 0xb62020,
        roughness: 0.52,
        metalness: 0.1
      }),
      tealBoard: new THREE.MeshStandardMaterial({
        color: 0x1f766e,
        roughness: 0.55,
        metalness: 0.15
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xebb94f,
        roughness: 0.24,
        metalness: 0.84,
        envMapIntensity: 1.4
      }),
      lampPole: new THREE.MeshStandardMaterial({
        color: 0xe6eaef,
        roughness: 0.34,
        metalness: 0.58
      }),
      lampBulb: new THREE.MeshStandardMaterial({
        color: 0xfff6e0,
        emissive: new THREE.Color(0xffc966),
        emissiveIntensity: 0.15,
        roughness: 0.2
      }),
      woodStake: new THREE.MeshStandardMaterial({
        color: 0x5c4330,
        roughness: 0.92
      }),
      whiteBark: new THREE.MeshStandardMaterial({
        color: 0xedeae2,
        roughness: 0.9
      }),
      treeTrunk: new THREE.MeshStandardMaterial({
        color: 0x624a38,
        roughness: 0.94
      }),
      foliage1: new THREE.MeshStandardMaterial({ color: 0x457536, roughness: 0.88 }),
      foliage2: new THREE.MeshStandardMaterial({ color: 0x5b8e44, roughness: 0.86 }),
      foliage3: new THREE.MeshStandardMaterial({ color: 0x6ea04e, roughness: 0.85 }),
      foliageDark: new THREE.MeshStandardMaterial({ color: 0x2f5527, roughness: 0.92 })
    };

    var buildingsMeta = [];
    var clickableMeshes = [];
    var animatables = {
      fountainPoints: null,
      fountainData: [],
      flags: [],
      clockHands: [],
      waterPlanes: [],
      clouds: [],
      streetLightPoints: [],
      lampBulbMat: mats.lampBulb,
      glassMat: mats.glass,
      glassDarkMat: mats.glassDark
    };

    function makeBox(w, h, d, mat, x, y, z, parent) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (parent) parent.add(mesh);
      return mesh;
    }

    function makeSignPlane(w, h, signOptions, x, y, z, rotY, parent) {
      var tex = T.createSignTexture(signOptions);
      var mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: (signOptions.bg === 'transparent'),
        roughness: signOptions.metallic ? 0.26 : 0.45,
        metalness: signOptions.metallic ? 0.72 : 0.08,
        side: THREE.DoubleSide
      });
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      if (rotY) mesh.rotation.y = rotY;
      if (parent) parent.add(mesh);
      return mesh;
    }

    function registerBuilding(group, meta) {
      group.name = meta.id;
      group.userData.buildingId = meta.id;
      group.traverse(function (obj) {
        if (obj.isMesh) {
          obj.userData.buildingId = meta.id;
          clickableMeshes.push(obj);
        }
      });
      meta.group = group;
      buildingsMeta.push(meta);
      root.add(group);
    }

    // =========================================================================
    // 通用高精 3D 凹陷立面教学楼/实验楼生成器（真正 3D 砖柱 + 凹窗 + 窗台 + 柱廊 + 女儿墙）
    // =========================================================================
    function addArticulatedAcademicWing(batch, cx, cz, lenX, lenZ, floors, options) {
      var opts = options || {};
      var floorH = 3.95;
      var groundH = 4.35;
      var totalH = groundH + (floors - 1) * floorH;
      var isEW = (lenX >= lenZ); // 东西长楼还是南北长楼

      // 1. 内退 0.42m 的玻璃与暗窗核心内核（确保每扇窗都有 42cm 真实立体进深与光影！）
      batch.add('glass', lenX - 0.84, totalH - 1.2, lenZ - 0.84, cx, totalH / 2 - 0.1, cz);

      // 2. 屋顶真实内凹防水屋面 + 四周厚砖女儿墙 + 浅米石材压顶
      batch.add('roofDeck', lenX - 0.5, 0.4, lenZ - 0.5, cx, totalH - 0.25, cz);
      var pH = 1.15;
      batch.add('brick', lenX, pH, 0.55, cx, totalH + pH / 2 - 0.1, cz + lenZ / 2 - 0.275);
      batch.add('brick', lenX, pH, 0.55, cx, totalH + pH / 2 - 0.1, cz - lenZ / 2 + 0.275);
      batch.add('brick', 0.55, pH, lenZ, cx + lenX / 2 - 0.275, totalH + pH / 2 - 0.1, cz);
      batch.add('brick', 0.55, pH, lenZ, cx - lenX / 2 + 0.275, totalH + pH / 2 - 0.1, cz);
      // 浅色屋顶压顶线条（航拍图 2 最显眼的白色轮廓边）
      batch.add('concreteLight', lenX + 0.24, 0.26, 0.72, cx, totalH + pH - 0.02, cz + lenZ / 2 - 0.275);
      batch.add('concreteLight', lenX + 0.24, 0.26, 0.72, cx, totalH + pH - 0.02, cz - lenZ / 2 + 0.275);
      batch.add('concreteLight', 0.72, 0.26, lenZ + 0.24, cx + lenX / 2 - 0.275, totalH + pH - 0.02, cz);
      batch.add('concreteLight', 0.72, 0.26, lenZ + 0.24, cx - lenX / 2 + 0.275, totalH + pH - 0.02, cz);

      // 屋顶设备间/楼梯间出屋面
      batch.add('concreteLight', Math.min(lenX * 0.14, 7.5), 2.3, Math.min(lenZ * 0.42, 6.2), cx, totalH + 1.15, cz);

      // 3. 沿长边与端边构建真实 3D 层间红砖横带、石材窗台线脚、竖向砖柱、金属窗框与底层白柱廊
      function articulateLongFace(alongX, faceCoord, spanLen, outwardSign) {
        var bayW = 4.6;
        var numBays = Math.max(2, Math.round(spanLen / bayW));
        var actualBay = spanLen / numBays;
        var startCoord = (alongX ? cx : cz) - spanLen / 2;
        var faceInset = faceCoord - outwardSign * 0.26;
        var mullionPos = faceCoord - outwardSign * 0.36;

        // 水平楼层红砖层间梁 & 白色石材窗台线
        for (var f = 0; f < floors; f++) {
          var yBot = (f === 0) ? 0 : (groundH + (f - 1) * floorH);
          var fH = (f === 0) ? groundH : floorH;
          var spandrelH = (f === 0) ? 0.65 : 1.18;
          var spandrelMat = (f === 0) ? 'concreteLight' : 'brick';

          // 层间腰墙
          if (alongX) {
            batch.add(spandrelMat, spanLen, spandrelH, 0.54, cx, yBot + fH - spandrelH / 2, faceInset);
            if (f > 0) {
              // 突出的浅米石材窗台线脚
              batch.add('concreteLight', spanLen + 0.12, 0.18, 0.66, cx, yBot + 0.72, faceInset + outwardSign * 0.04);
              // 底层柱廊顶白线
            } else {
              batch.add('concreteLight', spanLen + 0.12, 0.32, 0.66, cx, groundH - 0.16, faceInset + outwardSign * 0.04);
            }
          } else {
            batch.add(spandrelMat, 0.54, spandrelH, spanLen, faceInset, yBot + fH - spandrelH / 2, cz);
            if (f > 0) {
              batch.add('concreteLight', 0.66, 0.18, spanLen + 0.12, faceInset + outwardSign * 0.04, yBot + 0.72, cz);
            } else {
              batch.add('concreteLight', 0.66, 0.32, spanLen + 0.12, faceInset + outwardSign * 0.04, groundH - 0.16, cz);
            }
          }

          // 逐开间构建真实 3D 竖向砖柱、白色点缀立柱与深色铝合金窗格
          for (var b = 0; b <= numBays; b++) {
            var pCoord = startCoord + b * actualBay;
            // 若预留了英雄入口开间（如博观楼玻璃幕墙），则跳过该段窗格
            if (opts.skipBay && opts.skipBay(alongX, outwardSign, pCoord, f)) continue;

            var isEnd = (b === 0 || b === numBays);
            var isWhitePilaster = (f > 0 && !isEnd && (b % 3 === 0));
            var pierW = isEnd ? 1.15 : 0.78;
            var pierMat = (f === 0) ? 'concreteLight' : (isWhitePilaster ? 'concreteLight' : 'brick');

            if (alongX) {
              batch.add(pierMat, pierW, fH, 0.58, pCoord, yBot + fH / 2, faceInset);
            } else {
              batch.add(pierMat, 0.58, fH, pierW, faceInset, yBot + fH / 2, pCoord);
            }

            // 开间内部 3D 铝合金窗框竖梃与横梃（每间 3 格真实窗格）
            if (b < numBays) {
              var midC = pCoord + actualBay / 2;
              if (opts.skipBay && opts.skipBay(alongX, outwardSign, midC, f)) continue;
              var winH = (f === 0) ? (groundH - 0.9) : (floorH - 1.35);
              var winMidY = (f === 0) ? (winH / 2 + 0.1) : (yBot + 0.72 + winH / 2);

              [-0.17, 0.17].forEach(function (frac) {
                var mc = midC + actualBay * frac;
                if (alongX) {
                  batch.add('darkMetal', 0.09, winH, 0.14, mc, winMidY, mullionPos);
                } else {
                  batch.add('darkMetal', 0.14, winH, 0.09, mullionPos, winMidY, mc);
                }
              });
              // 上悬亮窗横框
              if (alongX) {
                batch.add('darkMetal', actualBay - 0.72, 0.09, 0.14, midC, winMidY + winH * 0.24, mullionPos);
              } else {
                batch.add('darkMetal', 0.14, 0.09, actualBay - 0.72, mullionPos, winMidY + winH * 0.24, midC);
              }
              // 每隔一间空调室外机暗色百叶格栅（航拍图 2 真实教学楼外墙细节）
              if (f > 0 && b % 2 === 1) {
                if (alongX) {
                  batch.add('darkMetal', 0.72, 0.52, 0.26, pCoord + 0.76, yBot + 0.42, faceInset + outwardSign * 0.16);
                } else {
                  batch.add('darkMetal', 0.26, 0.52, 0.72, faceInset + outwardSign * 0.16, yBot + 0.42, pCoord + 0.76);
                }
              }
            }
          }
        }
      }

      if (isEW) {
        articulateLongFace(true, cz + lenZ / 2, lenX, 1);
        articulateLongFace(true, cz - lenZ / 2, lenX, -1);
        // 东西两侧厚实红砖山墙 + 标志性竖向窄条采光缝（知行楼/知新楼实拍特征）
        [-1, 1].forEach(function (sx) {
          var ex = cx + sx * (lenX / 2 - 0.35);
          batch.add('brick', 0.7, totalH, lenZ, ex, totalH / 2, cz);
          // 端墙双竖向窄窗凹缝
          [-2.2, 2.2].forEach(function (sz) {
            batch.add('darkMetal', 0.26, totalH - 3.6, 0.85, ex + sx * 0.28, totalH / 2 + 0.4, cz + sz);
          });
        });
      } else {
        articulateLongFace(false, cx + lenX / 2, lenZ, 1);
        articulateLongFace(false, cx - lenX / 2, lenZ, -1);
        // 南北山墙
        [-1, 1].forEach(function (sz) {
          var ez = cz + sz * (lenZ / 2 - 0.35);
          batch.add('brick', lenX, totalH, 0.7, cx, totalH / 2, ez);
          [-2.2, 2.2].forEach(function (sx) {
            batch.add('darkMetal', 0.85, totalH - 3.6, 0.26, cx + sx, totalH / 2 + 0.4, ez + sz * 0.28);
          });
        });
      }

      return totalH;
    }

    // 屋顶倾斜蓝色光伏太阳能板支架组
    function addRooftopSolar(parent, x, roofY, z, w, d) {
      var sg = new THREE.Group();
      sg.position.set(x, roofY + 0.1, z);
      var rows = Math.max(2, Math.round(d / 3.8));
      var rowD = (d - 1.2) / rows;
      for (var r = 0; r < rows; r++) {
        var rz = -d / 2 + 0.6 + rowD * (r + 0.5);
        var panel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, rowD * 0.82), mats.solar);
        panel.position.set(0, 0.55, rz);
        panel.rotation.x = 0.24;
        panel.castShadow = true;
        panel.receiveShadow = true;
        sg.add(panel);
        // 铝合金支撑架
        makeBox(w * 0.9, 0.48, 0.12, mats.silverMetal, 0, 0.24, rz - rowD * 0.22, sg);
      }
      parent.add(sg);
    }

    // =========================================================================
    // 1. 校园大地、精密路网、广场铺装与衡水湖湿地远景
    // =========================================================================
    function buildEnvironment() {
      var env = new THREE.Group();
      env.name = 'Campus_Environment_And_Roads';

      // 外围华北平原与湿地绿地基底
      var outerGround = new THREE.Mesh(
        new THREE.PlaneGeometry(1300, 1300),
        new THREE.MeshStandardMaterial({ map: grassMap, color: 0xb7c9a6, roughness: 0.98 })
      );
      outerGround.rotation.x = -Math.PI / 2;
      outerGround.position.y = -0.22;
      outerGround.receiveShadow = true;
      env.add(outerGround);

      // 远景衡水湖国家级湿地水域（北侧 z = -175 ~ -430）
      var lake = new THREE.Mesh(new THREE.PlaneGeometry(1050, 260), mats.lakeWater);
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(0, -0.09, -305);
      lake.receiveShadow = true;
      env.add(lake);
      animatables.waterPlanes.push(lake);
      // 衡水湖湿地堤岸与远景田块色带（呼应航拍图 2 背景的农田与湿地色块）
      makeBox(1050, 0.35, 18, mats.grassDeep, 0, -0.04, -172, env).castShadow = false;
      var fieldColors = [0x6e8f52, 0x8ea162, 0x5c7f47, 0x9b9e68];
      for (var fi = -5; fi <= 5; fi++) {
        var fm = new THREE.MeshStandardMaterial({ color: fieldColors[Math.abs(fi) % 4], roughness: 0.98 });
        makeBox(85, 0.08, 30, fm, fi * 92, -0.15, -154, env).castShadow = false;
      }

      // 校园红线平整草坪基地
      makeBox(414, 0.16, 260, mats.grass, -28, -0.08, -10, env).castShadow = false;

      // 校门外观湖街主干道（正南 z = +134）
      makeBox(620, 0.12, 16, mats.asphalt, -20, 0.01, 134, env).castShadow = false;
      for (var sx = -260; sx <= 240; sx += 16) {
        makeBox(7.2, 0.03, 0.32, mats.concreteLight, sx, 0.08, 134, env).castShadow = false;
      }
      // 校门前黄色禁停网格线（实拍与航拍标志细节）
      var yGrid = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 11),
        new THREE.MeshBasicMaterial({ map: yellowGridMap, transparent: true, opacity: 0.9 })
      );
      yGrid.rotation.x = -Math.PI / 2;
      yGrid.position.set(0, 0.095, 131);
      env.add(yGrid);

      // 校门外广场石材铺装
      makeBox(132, 0.14, 18, mats.sidewalk, 0, 0.02, 118, env).castShadow = false;

      // 校内中轴石材大广场（从校门一路向北延伸至红砖连廊与钟楼）
      makeBox(74, 0.14, 178, mats.plaza, 0, 0.03, 24, env).castShadow = false;

      // 校内环形柏油主干道 + 白色边线
      makeBox(382, 0.12, 8.5, mats.asphalt, -30, 0.02, 92, env).castShadow = false;
      makeBox(382, 0.12, 8.5, mats.asphalt, -30, 0.02, -62, env).castShadow = false;
      makeBox(372, 0.12, 7.5, mats.asphalt, -30, 0.02, -124, env).castShadow = false;
      makeBox(8.5, 0.12, 226, mats.asphalt, -122, 0.02, -16, env).castShadow = false;
      makeBox(8.5, 0.12, 226, mats.asphalt, 118, 0.02, -16, env).castShadow = false;
      // 东侧花道柏油路白色边线与精致人行石板路（还原图 7 右下角实景路面）
      makeBox(0.22, 0.14, 134, mats.concreteLight, 121.8, 0.04, 10, env).castShadow = false;
      makeBox(4.4, 0.16, 134, mats.sidewalk, 124.2, 0.05, 10, env).castShadow = false;

      // 各建筑组团硬质铺装基底
      makeBox(86, 0.11, 132, mats.sidewalk, -78, 0.02, 16, env).castShadow = false;
      makeBox(86, 0.11, 132, mats.sidewalk, 78, 0.02, 16, env).castShadow = false;
      makeBox(96, 0.12, 46, mats.sidewalk, -82, 0.03, -90, env).castShadow = false;
      makeBox(102, 0.12, 62, mats.sidewalk, 86, 0.03, -88, env).castShadow = false;
      makeBox(96, 0.12, 48, mats.sidewalk, 0, 0.03, -92, env).castShadow = false;

      // 校园周边围墙（带石材立柱节奏）
      var wallBatch = createBoxBatcher(4.5);
      wallBatch.add('sandstone', 180, 2.5, 0.55, -138, 1.25, 114);
      wallBatch.add('sandstone', 128, 2.5, 0.55, 111, 1.25, 114);
      wallBatch.add('brick', 410, 2.6, 0.55, -28, 1.3, -138);
      wallBatch.add('brick', 0.55, 2.6, 252, -233, 1.3, -12);
      wallBatch.add('brick', 0.55, 2.6, 252, 176, 1.3, -12);
      wallBatch.buildInto(env, mats, true, true);

      // 轻盈高空云层
      var cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 1.0, transparent: true, opacity: 0.82
      });
      [[-150, 132, -170], [70, 142, -210], [200, 122, -90], [-230, 136, 40], [30, 146, 110]].forEach(function (pos) {
        var cg = new THREE.Group();
        cg.position.set(pos[0], pos[1], pos[2]);
        [[0, 0, 0, 18], [16, -2, 3, 13], [-14, -1, -2, 14], [7, 3, -5, 11]].forEach(function (p) {
          var puff = new THREE.Mesh(new THREE.SphereGeometry(p[3], 12, 10), cloudMat);
          puff.scale.set(1.65, 0.4, 1.0);
          puff.position.set(p[0], p[1], p[2]);
          cg.add(puff);
        });
        env.add(cg);
        animatables.clouds.push(cg);
      });

      root.add(env);
    }

    // =========================================================================
    // 2. 正南主校门（1:1 还原航拍图 2：米黄石材凯旋门 + 顶部竖凹檐口 + 双弧形柱廊翼墙）
    // =========================================================================
    function buildMainGate() {
      var g = new THREE.Group();
      g.position.set(0, 0, 113);
      var b = createBoxBatcher(4.0);

      // 基座台阶
      b.add('concreteLight', 34, 0.36, 7.6, 0, 0.18, 0);

      // 四根成对凹槽干挂石材主柱（中宽车行道 + 两侧人行通道）
      [-13.0, -7.4, 7.4, 13.0].forEach(function (px) {
        b.add('sandstone', 2.45, 8.8, 3.4, px, 4.55, 0);
        // 柱脚基座与多级柱头线条
        b.add('concreteLight', 2.85, 0.9, 3.8, px, 0.55, 0);
        b.add('concreteLight', 2.85, 0.55, 3.8, px, 8.65, 0);
        // 柱身精致竖向凹槽线
        b.add('darkMetal', 0.18, 6.2, 0.12, px - 0.55, 4.7, 1.72);
        b.add('darkMetal', 0.18, 6.2, 0.12, px + 0.55, 4.7, 1.72);
      });

      // 中央宏伟门楼横梁 + 多层叠级挑檐（微拱形态）
      b.add('sandstone', 30.2, 2.95, 3.6, 0, 10.25, 0);
      b.add('concreteLight', 31.6, 0.52, 4.3, 0, 11.9, 0);
      b.add('sandstone', 29.4, 0.72, 3.5, 0, 12.45, 0);
      b.add('concreteLight', 22.0, 0.42, 3.3, 0, 12.95, 0);
      // 门楼上檐口标志性竖向凹窗装饰列（还原实拍校门细腻古典现代感）
      for (var fx = -12.6; fx <= 12.6; fx += 1.4) {
        if (Math.abs(fx) < 7.2) continue;
        b.add('darkMetal', 0.35, 1.35, 0.18, fx, 10.25, 1.78);
      }

      // 两侧门卫室（凹陷深色窗）
      [-10.2, 10.2].forEach(function (gx) {
        b.add('sandstone', 3.4, 3.8, 2.8, gx, 2.05, -0.3);
        b.add('glassDark', 2.2, 1.85, 2.9, gx, 2.35, -0.3);
        b.add('concreteLight', 3.7, 0.28, 3.1, gx, 4.02, -0.3);
      });

      // 电动伸缩铁艺大门
      for (var ix = -6.0; ix <= 6.0; ix += 0.55) {
        b.add('darkMetal', 0.08, 1.85, 0.1, ix, 1.1, 0);
      }
      b.add('darkMetal', 12.4, 0.14, 0.16, 0, 2.0, 0);
      b.add('darkMetal', 12.4, 0.14, 0.16, 0, 0.42, 0);

      // 左右对称弧形外展石材柱廊翼墙（每侧 7 根柱，平滑向前展弧）
      [-1, 1].forEach(function (side) {
        var wingCount = 7;
        for (var i = 0; i < wingCount; i++) {
          var t = (i + 1) / wingCount;
          var wx = side * (15.4 + i * 2.75);
          var wz = Math.sin(t * 1.18) * 4.4;
          var rot = -side * t * 0.27;
          var pH = 6.5 - i * 0.16;

          // 柱身、柱础与顶部挑檐
          b.add('sandstone', 1.28, pH, 1.55, wx, pH / 2, wz, 0, rot, 0);
          b.add('concreteLight', 1.52, 0.42, 1.82, wx, pH + 0.14, wz, 0, rot, 0);
          b.add('concreteLight', 1.48, 0.48, 1.78, wx, 0.24, wz, 0, rot, 0);
          if (i < wingCount - 1) {
            var nx = side * (15.4 + (i + 1) * 2.75);
            var nz = Math.sin(((i + 2) / wingCount) * 1.18) * 4.4;
            var mx = (wx + nx) / 2, mz = (wz + nz) / 2;
            var segLen = Math.hypot(nx - wx, nz - wz);
            var segRot = -Math.atan2(nz - wz, nx - wx);
            b.add('sandstone', segLen + 0.2, 0.92, 1.38, mx, pH - 0.55, mz, 0, segRot, 0);
            b.add('darkMetal', segLen, 2.3, 0.1, mx, 1.4, mz, 0, segRot, 0);
          }
        }
      });

      // 校门西侧外墙红色宣传展板（航拍图 2 左下角真实细节）
      b.add('concreteLight', 10.8, 3.3, 0.55, -44, 1.65, 2.5);
      b.buildInto(g, mats);

      // 门前花岗岩球形防撞石墩（航拍与实拍门前常见细节）
      for (var bx = -22; bx <= 22; bx += 4.4) {
        if (Math.abs(bx) < 7.5) continue;
        var bollard = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), mats.sandstone);
        bollard.position.set(bx, 0.36, 7.6);
        bollard.castShadow = true;
        g.add(bollard);
      }

      // 门额双面深红色“冀州滏运中学”牌匾
      makeSignPlane(15.2, 2.35, {
        text: '冀州滏运中学',
        bg: '#e6dbc7',
        color: '#a81818',
        fontSize: 74,
        letterSpacing: 16,
        shadow: true
      }, 0, 10.25, 1.84, 0, g);
      makeSignPlane(15.2, 2.35, {
        text: '冀州滏运中学',
        bg: '#e6dbc7',
        color: '#a81818',
        fontSize: 74,
        letterSpacing: 16,
        shadow: true
      }, 0, 10.25, -1.84, Math.PI, g);

      makeSignPlane(9.8, 2.55, {
        text: '厚德博学 · 追求卓越',
        bg: '#b52222',
        color: '#ffe59c',
        fontSize: 48
      }, -44, 1.72, 2.8, 0, g);

      // 进门后的迎宾校训花坛与巨型泰山景观石（航拍图 2 门内第一进景观）
      makeBox(36, 0.3, 12.5, mats.grass, 0, 0.16, -18, g).castShadow = false;
      makeBox(36.6, 0.4, 0.42, mats.concreteLight, 0, 0.22, -11.75, g);
      makeBox(36.6, 0.4, 0.42, mats.concreteLight, 0, 0.22, -24.25, g);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.7, 2), mats.sandstone);
      rock.scale.set(2.25, 1.0, 0.62);
      rock.position.set(0, 1.95, -18);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
      makeSignPlane(5.2, 1.6, {
        text: '滏 运 中 学',
        bg: 'transparent',
        color: '#9e1919',
        fontSize: 56,
        shadow: true
      }, 0, 2.05, -16.25, 0, g);

      registerBuilding(g, {
        id: 'gate',
        name: '正南主校门（冀州滏运中学）',
        category: '校园门户',
        desc: '采用暖米色干挂石材砌筑的对称凯旋门式主校门，上檐配古典现代竖凹窗饰，两侧对称展开七柱弧形石材柱廊翼墙，门前设球形花岗岩石墩与黄色禁停标线，门内迎宾花坛矗立大型校训石。',
        specs: [
          { label: '建筑跨度', value: '约 70 米（含双弧形柱廊）' },
          { label: '门楼总高', value: '13.2 米' },
          { label: '立面材质', value: '米黄干挂石材 + 铁艺大门' },
          { label: '门额题字', value: '冀州滏运中学' }
        ],
        labelPos: new THREE.Vector3(0, 16, 113),
        focusPos: new THREE.Vector3(0, 14, 158),
        focusTarget: new THREE.Vector3(0, 6.5, 111)
      });
    }

    // =========================================================================
    // 3. 双半月景观池 + 碧水汉白玉单孔拱桥（精准融合航拍图 2 双半月水池 + 实景图 5 拱桥与知新楼）
    // =========================================================================
    function buildWaterAndBridge() {
      var g = new THREE.Group();
      g.position.set(0, 0, 76);

      // 3A. 航拍图 2 中轴正中的对称双半月形倒影池（向北弧展，中间石桥贯通南北）
      var pondBasin = new THREE.Mesh(
        new THREE.CylinderGeometry(16.8, 16.8, 0.44, 36, 1, false, Math.PI / 2, Math.PI),
        mats.blackGranite
      );
      pondBasin.scale.set(1.1, 1, 0.65);
      pondBasin.position.set(0, -0.04, 6.5);
      g.add(pondBasin);

      var waterShape = new THREE.Shape();
      waterShape.absarc(0, 0, 16.2, 0, Math.PI, false);
      waterShape.closePath();
      var waterGeo = new THREE.ShapeGeometry(waterShape, 36);
      var waterMesh = new THREE.Mesh(waterGeo, mats.waterPond);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.scale.set(1.1, 0.65, 1);
      waterMesh.position.set(0, 0.24, 6.5);
      waterMesh.receiveShadow = true;
      g.add(waterMesh);
      animatables.waterPlanes.push(waterMesh);

      // 3B. 知新楼西前方的碧水景观湖面 + 全周雕花汉白玉石栏与单孔石拱桥（1:1 还原实景图 5！）
      var eastPond = new THREE.Group();
      eastPond.position.set(24, 0, -4.5);

      makeBox(25.6, 0.5, 16.5, mats.blackGranite, 0, -0.06, 0, eastPond).castShadow = false;
      var eWater = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 15.2), mats.waterPond);
      eWater.rotation.x = -Math.PI / 2;
      eWater.position.y = 0.25;
      eWater.receiveShadow = true;
      eastPond.add(eWater);
      animatables.waterPlanes.push(eWater);

      // 合批构建精细汉白玉池岸雕花石栏（带方柱莲花头与栏板，还原图 5 前景左右护栏）
      var railBatch = createBoxBatcher(3.0);
      function addStoneBalustrade(x1, z1, x2, z2, count) {
        var dx = x2 - x1, dz = z2 - z1;
        var len = Math.hypot(dx, dz);
        var ang = Math.atan2(dx, dz);
        var mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
        railBatch.add('marble', 0.44, 0.32, len, mx, 0.26, mz, 0, ang, 0);
        railBatch.add('marble', 0.22, 0.72, len, mx, 0.82, mz, 0, ang, 0);
        railBatch.add('marble', 0.34, 0.16, len, mx, 1.24, mz, 0, ang, 0);
        for (var i = 0; i <= count; i++) {
          var t = i / count;
          var px = x1 + dx * t, pz = z1 + dz * t;
          railBatch.add('marble', 0.42, 1.46, 0.42, px, 0.82, pz, 0, ang, 0);
          railBatch.add('marble', 0.30, 0.22, 0.30, px, 1.64, pz, 0, ang, 0);
        }
      }

      addStoneBalustrade(-12.4, 7.8, -12.4, -7.8, 6);
      addStoneBalustrade(12.4, 7.8, 12.4, -7.8, 6);
      addStoneBalustrade(-12.4, 7.8, 12.4, 7.8, 9);
      addStoneBalustrade(-12.4, -7.8, 12.4, -7.8, 9);

      // 标志性汉白玉单孔拱桥（横跨东碧水湖，低角度望去正对后方知新楼！）
      var bridgeSpan = 17.6;
      var bridgeW = 4.8;
      var segs = 18;
      for (var s = 0; s < segs; s++) {
        var t0 = s / segs, t1 = (s + 1) / segs, tm = (t0 + t1) * 0.5;
        var x0 = (t0 - 0.5) * bridgeSpan;
        var x1 = (t1 - 0.5) * bridgeSpan;
        var xm = (x0 + x1) * 0.5;
        var dx = x1 - x0;

        var y0 = 0.42 + Math.sin(t0 * Math.PI) * 2.45;
        var y1 = 0.42 + Math.sin(t1 * Math.PI) * 2.45;
        var ym = 0.42 + Math.sin(tm * Math.PI) * 2.45;
        var slope = Math.atan2(y1 - y0, dx);
        var segLen = Math.hypot(dx, y1 - y0) + 0.08;

        var archThick = 0.62 + (1 - Math.sin(tm * Math.PI)) * 1.1;
        railBatch.add('marble', segLen, archThick, bridgeW, xm, ym - archThick / 2, 0, 0, 0, slope);

        [-bridgeW / 2 - 0.05, bridgeW / 2 + 0.05].forEach(function (fz) {
          railBatch.add('concreteLight', segLen, 0.24, 0.16, xm, ym - archThick + 0.14, fz, 0, 0, slope);
          railBatch.add('marble', segLen, 0.88, 0.24, xm, ym + 0.48, fz * 0.92, 0, 0, slope);
          railBatch.add('marble', segLen, 0.16, 0.36, xm, ym + 0.98, fz * 0.92, 0, 0, slope);
        });

        if (s % 2 === 0 || s === segs - 1) {
          var px = (s === segs - 1) ? x1 : x0;
          var py = (s === segs - 1) ? y1 : y0;
          [-bridgeW / 2 + 0.24, bridgeW / 2 - 0.24].forEach(function (rz) {
            railBatch.add('marble', 0.38, 1.32, 0.38, px, py + 0.65, rz);
            railBatch.add('marble', 0.28, 0.22, 0.28, px, py + 1.4, rz);
          });
        }
      }
      railBatch.add('marble', 2.0, 1.45, bridgeW + 0.6, -bridgeSpan / 2 + 0.4, 0.55, 0);
      railBatch.add('marble', 2.0, 1.45, bridgeW + 0.6, bridgeSpan / 2 - 0.4, 0.55, 0);

      railBatch.buildInto(eastPond, mats);
      g.add(eastPond);

      // 中轴正中穿过双半月池的平整花岗岩礼仪石桥
      makeBox(6.8, 0.48, 13.5, mats.marble, 0, 0.34, 0.5, g);
      makeBox(0.32, 0.88, 13.5, mats.marble, -3.25, 0.84, 0.5, g);
      makeBox(0.32, 0.88, 13.5, mats.marble, 3.25, 0.84, 0.5, g);

      registerBuilding(g, {
        id: 'bridge',
        name: '双半月景观池与汉白玉拱桥',
        category: '园林水景',
        desc: '校门内中轴水景由对称双半月倒影池与知新楼前碧波景观湖组成，湖面飞架雕花汉白玉单孔拱桥，全周配莲花望柱与石雕栏板。立于南岸远望，拱桥倒影与后方知新楼构成滏运最具诗意的经典画卷。',
        specs: [
          { label: '水景布局', value: '双半月池 + 知新楼前碧水湖' },
          { label: '拱桥跨度', value: '17.6 米单孔石拱桥' },
          { label: '栏板材质', value: '精雕汉白玉 / 青白花岗岩' },
          { label: '最佳机位', value: '南岸斜望拱桥与知新楼' }
        ],
        labelPos: new THREE.Vector3(24, 6.2, 71.5),
        focusPos: new THREE.Vector3(11.5, 3.1, 86.5),
        focusTarget: new THREE.Vector3(44, 6.2, 69)
      });
    }

    // =========================================================================
    // 4. 中轴暖赭石拼花广场与“三重门”喷泉雕塑（1:1 还原图 2 & 图 6）
    // =========================================================================
    function buildCentralPlazaAndFountain() {
      var g = new THREE.Group();
      g.position.set(0, 0, 10);

      // 两侧双排乔木绿篱草坪带（航拍图 2 最核心的绿色轴线）
      [-24.2, 24.2].forEach(function (lx) {
        makeBox(11.5, 0.22, 92, mats.grass, lx, 0.11, 2, g).castShadow = false;
        makeBox(11.8, 0.28, 0.35, mats.concreteLight, lx, 0.14, 48, g);
        makeBox(11.8, 0.28, 0.35, mats.concreteLight, lx, 0.14, -44, g);
      });

      // 中央暖赭石与米白几何拼花广场（航拍图 2 中心广场特色铺装）
      var sqMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(34, 42),
        new THREE.MeshStandardMaterial({ map: centerSquareMap, roughness: 0.82 })
      );
      sqMesh.rotation.x = -Math.PI / 2;
      sqMesh.position.set(0, 0.12, 0);
      sqMesh.receiveShadow = true;
      g.add(sqMesh);

      // 广场南端圆形小绿岛与造型灌木（航拍图 2 喷泉正南方的圆弧图案）
      var roundPlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, 0.24, 32), mats.concreteLight);
      roundPlinth.position.set(0, 0.14, 31);
      roundPlinth.receiveShadow = true;
      g.add(roundPlinth);
      var roundGrass = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.28, 32), mats.grass);
      roundGrass.position.set(0, 0.16, 31);
      g.add(roundGrass);

      // 标志性建筑：双层抛光黑色花岗岩方形喷泉水池（18.8m × 18.8m）
      var fb = createBoxBatcher(3.0);
      fb.add('blackGranite', 19.6, 0.36, 19.6, 0, 0.18, 0);
      fb.add('blackGranite', 18.0, 0.48, 18.0, 0, 0.26, 0);
      // 池中错落黑色花岗岩阶梯台座（刻金色校训）
      fb.add('blackGranite', 10.6, 0.72, 10.6, 0, 0.68, 0);
      fb.add('blackGranite', 7.2, 0.95, 7.2, 0, 0.85, 0);

      // 三座高低错落、倾角交织的拉丝深灰金属“门”形框架（完全还原实景图 6！）
      function addPortalFrame(width, height, thick, depth, x, z, rotY) {
        var halfW = width / 2;
        var cos = Math.cos(rotY), sin = Math.sin(rotY);
        function localToWorld(lx, ly, lz) {
          return [x + lx * cos + lz * sin, 0.52 + ly, z - lx * sin + lz * cos];
        }
        var pL = localToWorld(-halfW + thick / 2, height / 2, 0);
        var pR = localToWorld(halfW - thick / 2, height / 2, 0);
        var pT = localToWorld(0, height - thick * 0.55, 0);
        var pEdge = localToWorld(0, height + 0.04, 0);

        fb.add('sculptureSteel', thick, height, depth, pL[0], pL[1], pL[2], 0, rotY, 0);
        fb.add('sculptureSteel', thick, height, depth, pR[0], pR[1], pR[2], 0, rotY, 0);
        fb.add('sculptureSteel', width, thick * 1.12, depth, pT[0], pT[1], pT[2], 0, rotY, 0);
        // 顶部及外缘银灰金属高光收边
        fb.add('silverMetal', width + 0.08, 0.12, depth + 0.08, pEdge[0], pEdge[1], pEdge[2], 0, rotY, 0);
      }

      // 前左框架（略低）
      addPortalFrame(5.6, 8.2, 0.86, 0.96, -2.55, 2.35, 0.14);
      // 前右框架（中高）
      addPortalFrame(6.2, 10.4, 0.92, 1.02, 2.45, 0.55, -0.12);
      // 后中主框架（最高大）
      addPortalFrame(7.4, 12.6, 0.98, 1.08, -0.25, -2.15, 0.04);
      fb.buildInto(g, mats);

      // 镜面池水
      var poolWater = new THREE.Mesh(new THREE.PlaneGeometry(17.0, 17.0), mats.waterDarkPool);
      poolWater.rotation.x = -Math.PI / 2;
      poolWater.position.y = 0.52;
      poolWater.receiveShadow = true;
      g.add(poolWater);
      animatables.waterPlanes.push(poolWater);

      // 池台正面金色刻字（图 6 细节：博学、勤奋、求真）
      makeSignPlane(9.6, 0.65, {
        text: '博 学      勤 奋      求 真',
        bg: 'transparent',
        color: '#e9c468',
        fontSize: 36
      }, 0, 0.82, 5.33, 0, g);

      // 动态多层抛物线喷泉水柱
      var dropletCount = 280;
      var positions = new Float32Array(dropletCount * 3);
      var fData = [];
      for (var i = 0; i < dropletCount; i++) {
        var jetIdx = i % 9;
        var angle = (jetIdx / 8) * Math.PI * 2;
        var isCenter = (jetIdx === 0);
        var sx = isCenter ? 0 : Math.cos(angle) * 2.8;
        var sz = isCenter ? 0 : Math.sin(angle) * 2.8;
        var vx = (Math.random() - 0.5) * (isCenter ? 1.1 : 1.9) + (isCenter ? 0 : Math.cos(angle) * 0.55);
        var vz = (Math.random() - 0.5) * (isCenter ? 1.1 : 1.9) + (isCenter ? 0 : Math.sin(angle) * 0.55);
        var vy = isCenter ? (7.2 + Math.random() * 2.4) : (4.8 + Math.random() * 1.7);
        fData.push({ sx: sx, sz: sz, vx: vx, vy: vy, vz: vz, phase: Math.random(), speed: 0.55 + Math.random() * 0.24 });
        positions[i * 3] = sx;
        positions[i * 3 + 1] = 1.0;
        positions[i * 3 + 2] = sz;
      }
      var pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      var pMat = new THREE.PointsMaterial({
        color: 0xe6f7ff, size: 0.32, transparent: true, opacity: 0.88, depthWrite: false
      });
      var points = new THREE.Points(pGeo, pMat);
      points.position.set(0, 0.9, 0);
      g.add(points);
      animatables.fountainPoints = points;
      animatables.fountainData = fData;

      registerBuilding(g, {
        id: 'landmark',
        name: '校园标志性建筑 · 三重门喷泉雕塑',
        category: '校园核心地标',
        desc: '位于校园中轴暖赭石拼花中心广场的标志性雕塑，由三座高低错落、角度交织的拉丝深灰金属“门”形框架矗立于双层黑花岗岩镜面喷泉水池之上，金属表面映射蓝天白云，寓意学子步步登高、迈向成才之门。',
        specs: [
          { label: '最高框架', value: '12.6 米' },
          { label: '黑石水池', value: '19.6 米 × 19.6 米' },
          { label: '框架材质', value: '拉丝深灰钢构 + 镜面水景' },
          { label: '广场铺装', value: '暖赭石几何拼花花岗岩' }
        ],
        labelPos: new THREE.Vector3(0, 15.5, 10),
        focusPos: new THREE.Vector3(14.5, 6.2, 31),
        focusTarget: new THREE.Vector3(-2.5, 7.6, -14)
      });
    }

    // =========================================================================
    // 5. 孔子像（万世师表）、三面红旗、红砖礼仪连廊、竖缝矮墙与 39 米红砖钟楼（还原图 2 & 图 6）
    // =========================================================================
    function buildConfuciusAndClockTower() {
      var g = new THREE.Group();
      var b = createBoxBatcher(4.5);

      // ---- 5A. 孔子像礼仪台座 (x = -3.2, z = -34，使图 6 机位下孔子像恰位于钟楼正前下方) ----
      var cx = -2.2, cz = -33;
      b.add('concreteLight', 28, 0.4, 14, 0, 0.2, cz);
      b.add('plaza', 24, 0.35, 11, 0, 0.55, cz);
      // 礼仪台背后白色汉白玉矮护栏（实景图 6 左侧可见）
      for (var rx = -18; rx <= -6; rx += 1.6) {
        b.add('marble', 0.24, 1.15, 0.24, rx, 1.1, cz - 5.2);
      }
      b.add('marble', 12.6, 0.16, 0.28, -12, 1.68, cz - 5.2);

      // 黑色抛光花岗岩须弥座（刻金字“万世师表”）
      b.add('blackGranite', 5.2, 0.55, 5.2, cx, 0.98, cz);
      b.add('blackGranite', 4.35, 2.35, 4.35, cx, 2.4, cz);
      b.add('blackGranite', 4.75, 0.32, 4.75, cx, 3.72, cz);

      // 须弥座右前角天然景观小石（实景图 6 细腻细节）
      var smallBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), mats.sandstone);
      smallBoulder.scale.set(1.1, 0.9, 0.8);
      smallBoulder.position.set(cx + 2.3, 1.15, cz + 2.1);
      smallBoulder.castShadow = true;
      g.add(smallBoulder);

      // 汉白玉孔子立像（精细多段雕塑）
      var statue = new THREE.Group();
      statue.position.set(cx, 3.88, cz);
      var robeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.32, 3.55, 20), mats.marble);
      robeBase.position.y = 1.78;
      robeBase.scale.set(1.08, 1, 0.82);
      robeBase.castShadow = true;
      statue.add(robeBase);
      var robeMid = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.08, 1.95, 20), mats.marble);
      robeMid.position.y = 4.35;
      robeMid.scale.set(1.18, 1, 0.78);
      robeMid.castShadow = true;
      statue.add(robeMid);
      // 宽袍大袖与胸前拱手
      var sleeves = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.25, 0.98), mats.marble);
      sleeves.position.set(0, 4.18, 0.44);
      sleeves.castShadow = true;
      statue.add(sleeves);
      var shoulders = new THREE.Mesh(new THREE.SphereGeometry(1.16, 18, 14), mats.marble);
      shoulders.scale.set(1.16, 0.54, 0.78);
      shoulders.position.y = 5.28;
      shoulders.castShadow = true;
      statue.add(shoulders);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), mats.marble);
      head.scale.set(0.92, 1.14, 0.96);
      head.position.y = 6.08;
      head.castShadow = true;
      statue.add(head);
      var beard = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 12), mats.marble);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 5.56, 0.44);
      statue.add(beard);
      var crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.52, 14), mats.marble);
      crown.position.y = 6.76;
      statue.add(crown);
      g.add(statue);

      makeSignPlane(3.9, 1.1, {
        text: '万世师表',
        bg: 'transparent',
        color: '#f4cd68',
        fontSize: 56,
        letterSpacing: 8,
        metallic: true
      }, cx, 2.42, cz + 2.2, 0, g);

      // 左侧三根高耸白色升旗杆与飘扬红旗（图 6 左侧三面红旗）
      [-9.8, -13.4, -17.0].forEach(function (fx, idx) {
        var poleH = idx === 1 ? 17.0 : 15.4;
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.14, poleH, 10), mats.lampPole);
        pole.position.set(fx, poleH / 2 + 0.3, cz - 1.4);
        pole.castShadow = true;
        g.add(pole);
        var finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), mats.gold);
        finial.position.set(fx, poleH + 0.35, cz - 1.4);
        g.add(finial);
        var flagGeo = new THREE.PlaneGeometry(2.6, 1.65, 10, 4);
        flagGeo.translate(1.3, 0, 0);
        var flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({
          color: 0xc91e1e, roughness: 0.62, side: THREE.DoubleSide
        }));
        flag.position.set(fx, poleH - 0.65, cz - 1.4);
        flag.castShadow = true;
        g.add(flag);
        animatables.flags.push({ mesh: flag, offset: idx * 1.4 });
      });

      // ---- 5B. 红砖礼仪连廊 + 右侧标志性五竖缝红砖景墙（实景图 6 中后景原貌！）----
      var pz = -48;
      b.add('brick', 68, 2.25, 6.2, 0, 6.7, pz);
      b.add('concreteLight', 68.6, 0.38, 6.6, 0, 7.98, pz);
      [-32, -26, -20, -14, -8, 8, 14, 20, 26, 32].forEach(function (px) {
        b.add('brick', 2.2, 5.7, 4.6, px, 2.85, pz);
        b.add('concreteLight', 2.45, 0.45, 4.85, px, 0.22, pz);
      });
      // 孔子像右后方的低矮红砖竖缝景墙（图 6 清晰可见的 5 条竖凹槽红砖矮墙）
      b.add('brick', 12.0, 3.8, 1.6, 7.2, 1.9, cz - 8.5);
      b.add('concreteLight', 12.2, 0.24, 1.75, 7.2, 3.9, cz - 8.5);
      for (var sl = 0; sl < 5; sl++) {
        b.add('darkMetal', 0.42, 2.4, 0.35, 3.2 + sl * 2.0, 2.0, cz - 7.7);
      }

      // ---- 5C. 39 米清华红砖钟楼（精准还原图 2 & 图 6 塔身 + T形暗色竖条 + 圆形时钟）----
      var tx = 3.2, tz = -55;
      b.add('brickDark', 6.8, 4.6, 6.8, tx, 2.3, tz);
      b.add('brick', 6.2, 34.0, 6.2, tx, 21.6, tz);
      b.add('concreteLight', 6.75, 0.55, 6.75, tx, 38.85, tz);
      b.add('brickDark', 6.4, 1.15, 6.4, tx, 39.65, tz);

      // 钟楼正面与背面标志性深色竖向凹槽 + 钟盘下方 T 形金属横饰（实景图 6 核心识别点！）
      b.add('darkMetal', 0.95, 19.5, 0.42, tx, 21.2, tz + 3.02);
      b.add('darkMetal', 0.95, 19.5, 0.42, tx, 21.2, tz - 3.02);
      b.add('darkMetal', 2.85, 0.92, 0.42, tx, 30.8, tz + 3.02);
      b.add('darkMetal', 2.85, 0.92, 0.42, tx, 30.8, tz - 3.02);

      b.buildInto(g, mats);

      // 四面高清实时时钟表盘（y = 34.8）
      [
        { pos: [tx, 34.8, tz + 3.16], rot: 0 },
        { pos: [tx, 34.8, tz - 3.16], rot: Math.PI },
        { pos: [tx + 3.16, 34.8, tz], rot: Math.PI / 2 },
        { pos: [tx - 3.16, 34.8, tz], rot: -Math.PI / 2 }
      ].forEach(function (df) {
        var faceGroup = new THREE.Group();
        faceGroup.position.set(df.pos[0], df.pos[1], df.pos[2]);
        faceGroup.rotation.y = df.rot;

        var dial = new THREE.Mesh(
          new THREE.CircleGeometry(1.72, 32),
          new THREE.MeshStandardMaterial({
            map: clockDialMap, roughness: 0.28,
            emissive: new THREE.Color(0xfff1cc), emissiveIntensity: 0.22
          })
        );
        faceGroup.add(dial);

        var hourPivot = new THREE.Group();
        hourPivot.position.z = 0.06;
        makeBox(0.14, 0.92, 0.04, mats.blackGranite, 0, 0.36, 0, hourPivot).castShadow = false;
        faceGroup.add(hourPivot);

        var minPivot = new THREE.Group();
        minPivot.position.z = 0.09;
        makeBox(0.09, 1.3, 0.04, mats.blackGranite, 0, 0.55, 0, minPivot).castShadow = false;
        faceGroup.add(minPivot);

        g.add(faceGroup);
        animatables.clockHands.push({ hour: hourPivot, minute: minPivot });
      });

      registerBuilding(g, {
        id: 'clocktower',
        name: '红砖钟楼、孔子像与礼仪连廊',
        category: '校园精神地标',
        desc: '校园中轴北端礼仪制高点：洁白庄严的汉白玉孔子立像巍然屹立于“万世师表”黑石基座，左侧三面红旗迎风招展；后方横跨清华红砖连廊与竖缝景墙，近 40 米高的红砖钟楼直耸云端，表盘与本机真实时间实时同步。',
        specs: [
          { label: '钟楼总高', value: '40.2 米' },
          { label: '孔子像高', value: '10.8 米（含须弥座）' },
          { label: '时钟功能', value: '四面实时走时表盘' },
          { label: '立面符号', value: '红砖竖槽 + T形暗色钟饰' }
        ],
        labelPos: new THREE.Vector3(tx, 43.2, tz),
        focusPos: new THREE.Vector3(14.5, 7.2, 29),
        focusTarget: new THREE.Vector3(0, 15, -48)
      });
    }

    // =========================================================================
    // 6. 东西对称 3D 真凹窗教学楼群 — 博观楼（西）与 知新楼/知行楼（东）
    //    （完美还原航拍图 2 + 博观楼图 3 + 知新楼图 5）
    // =========================================================================
    function buildTeachingClusters() {
      // ----- 6A. 西侧教学楼群：博观楼群 -----
      var westGroup = new THREE.Group();
      var wb = createBoxBatcher(5.2);

      // 南北主脊楼（面朝中轴广场）
      var roofH = addArticulatedAcademicWing(wb, -48, 16, 14.5, 114, 4);
      // 3 栋平行东西教学翼（南翼预留博观楼英雄玻璃幕墙入口开间）
      addArticulatedAcademicWing(wb, -83, 66, 62, 14.5, 4, {
        skipBay: function (alongX, sign, coord) {
          return alongX && sign === 1 && coord > -91 && coord < -65;
        }
      });
      addArticulatedAcademicWing(wb, -83, 18, 62, 14.5, 4);
      addArticulatedAcademicWing(wb, -83, -32, 62, 14.5, 4);

      // 南端内角 2 层米黄石材门厅附楼（航拍图 2 左前角标志体块 + 镂空石材花窗 + 竖条窗）
      wb.add('sandstone', 12.2, 8.4, 12.2, -42.5, 4.2, 72.5);
      wb.add('concreteLight', 12.8, 0.45, 12.8, -42.5, 8.55, 72.5);
      for (var sl = -3.6; sl <= 3.6; sl += 1.8) {
        wb.add('darkMetal', 0.48, 5.4, 0.35, -42.5 + sl, 4.3, 78.62);
      }

      // === 实景图 3 英雄细节：博观楼 L 形内庭院 + 通高蓝玻璃幕墙 + 悬挑斜拉玻璃大雨棚 ===
      var bgX = -78, bgZ = 73.25;
      // 左侧向前探出的 L 形垂直红砖配楼（精确还原实景图 3 左侧阳光斜照的红砖侧翼！）
      wb.add('brick', 11.0, roofH, 10.5, bgX - 18.5, roofH / 2, bgZ + 4.8);
      wb.add('concreteLight', 11.4, 0.3, 10.9, bgX - 18.5, roofH + 0.15, bgZ + 4.8);
      // 左侧翼楼向院内开的深凹竖窗与浅米垂直线条
      for (var lf = 0; lf < 3; lf++) {
        var ly = 4.6 + lf * 3.95;
        wb.add('glassDark', 0.35, 2.75, 2.4, bgX - 12.95, ly, bgZ + 3.2);
        wb.add('glassDark', 0.35, 2.75, 2.4, bgX - 12.95, ly, bgZ + 7.2);
        wb.add('concreteLight', 0.42, 0.38, 2.5, bgX - 12.92, ly - 1.48, bgZ + 3.2);
        wb.add('concreteLight', 0.42, 0.38, 2.5, bgX - 12.92, ly - 1.48, bgZ + 7.2);
      }

      // 博观楼中央 3 层通高凹陷蓝玻璃幕墙（bgX - 12 ~ bgX + 12）
      wb.add('glass', 24.4, 12.4, 0.5, bgX, 9.5, bgZ - 0.35);
      // 红砖结构柱框架 + 顶部四层标志性米白石材竖向短柱（图 3 经典节奏）
      [-12.2, -6.1, 0, 6.1, 12.2].forEach(function (dx) {
        wb.add('brick', 1.15, roofH, 1.0, bgX + dx, roofH / 2, bgZ + 0.05);
      });
      [-6.1, 0, 6.1].forEach(function (dx) {
        wb.add('concreteLight', 1.24, 3.2, 1.08, bgX + dx, 13.9, bgZ + 0.08);
      });
      // 玻璃幕墙细密深灰铝合金水平/竖向网格梃
      for (var mx = -10.2; mx <= 10.2; mx += 2.04) {
        wb.add('darkMetal', 0.12, 11.8, 0.18, bgX + mx, 9.6, bgZ - 0.05);
      }
      [7.8, 11.8, 15.4].forEach(function (my) {
        wb.add('brick', 25.4, 0.72, 0.85, bgX, my, bgZ + 0.02);
      });
      wb.add('brick', 25.8, 1.4, 1.05, bgX, roofH - 0.45, bgZ + 0.1);

      // 悬挑钢构玻璃大雨棚（主次钢梁 + 6 根对角斜拉钢索）
      wb.add('silverMetal', 21.2, 0.28, 0.3, bgX, 4.7, bgZ + 5.15);
      for (var bx = -9.6; bx <= 9.6; bx += 2.4) {
        wb.add('silverMetal', 0.14, 0.24, 5.2, bgX + bx, 4.62, bgZ + 2.6);
      }
      // 底层红色迎宾立柱（贴金色竖联）、玻璃感应大门与石材入口台阶
      wb.add('redAccent', 1.0, 4.35, 1.0, bgX - 3.8, 2.18, bgZ + 0.85);
      wb.add('redAccent', 1.0, 4.35, 1.0, bgX + 3.8, 2.18, bgZ + 0.85);
      wb.add('glassDark', 13.0, 3.7, 0.3, bgX, 1.9, bgZ + 0.2);
      wb.add('concreteGrey', 23.0, 0.55, 3.6, bgX, 0.275, bgZ + 2.3);
      wb.add('concreteGrey', 23.6, 0.28, 4.6, bgX, 0.14, bgZ + 2.8);
      // 不锈钢台阶护栏（图 3 前景左右）
      [-9.5, 9.5].forEach(function (hx) {
        wb.add('silverMetal', 4.6, 0.08, 0.08, bgX + hx, 1.25, bgZ + 4.4);
        wb.add('silverMetal', 0.08, 1.05, 0.08, bgX + hx - 2.2, 0.75, bgZ + 4.4);
        wb.add('silverMetal', 0.08, 1.05, 0.08, bgX + hx + 2.2, 0.75, bgZ + 4.4);
      });

      wb.buildInto(westGroup, mats);

      // 博观楼半透明玻璃雨棚盖板 + 6 根正确锚固的斜拉钢拉杆
      makeBox(21.0, 0.16, 5.1, mats.glassCanopy, bgX, 4.82, bgZ + 2.6, westGroup);
      [-8.4, -5.0, -1.7, 1.7, 5.0, 8.4].forEach(function (tx) {
        var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 8), mats.silverMetal);
        rod.position.set(bgX + tx, 6.72, bgZ + 2.45);
        rod.rotation.x = -0.78; // 上端紧锁墙柱，下端拉住雨棚前缘
        westGroup.add(rod);
      });

      // 大雨棚前沿高耸金色立字 “博 观 楼”（实景图 3 标志视觉）
      makeSignPlane(15.2, 2.55, {
        text: '博   观   楼',
        bg: 'transparent',
        color: '#f5cc66',
        fontSize: 84,
        shadow: true,
        metallic: true
      }, bgX, 6.22, bgZ + 5.12, 0, westGroup);

      // 红色门楣横幅与两侧金字竖联
      makeSignPlane(7.2, 0.92, {
        text: '博学笃行  追求卓越',
        bg: '#b51c1c',
        color: '#ffe48f',
        fontSize: 40
      }, bgX, 3.92, bgZ + 1.38, 0, westGroup);
      makeSignPlane(0.85, 3.2, {
        text: '博观而约取',
        vertical: true,
        bg: '#b51c1c',
        color: '#ffe48f',
        fontSize: 36
      }, bgX - 3.8, 2.0, bgZ + 1.37, 0, westGroup);
      makeSignPlane(0.85, 3.2, {
        text: '厚积而薄发',
        vertical: true,
        bg: '#b51c1c',
        color: '#ffe48f',
        fontSize: 36
      }, bgX + 3.8, 2.0, bgZ + 1.37, 0, westGroup);

      // 西翼屋顶蓝色光伏太阳能板阵列（航拍图 2 左前角屋顶）
      addRooftopSolar(westGroup, -48, roofH, 63, 11.2, 18);
      addRooftopSolar(westGroup, -48, roofH, 41, 11.2, 15);
      // 内庭院绿地
      makeBox(48, 0.16, 28, mats.grass, -83, 0.08, 42, westGroup).castShadow = false;
      makeBox(48, 0.16, 28, mats.grass, -83, 0.08, -7, westGroup).castShadow = false;

      registerBuilding(westGroup, {
        id: 'boguan',
        name: '博观楼与西侧教学楼群',
        category: '核心教学区',
        desc: '清华大学建筑设计院规划的西侧三进庭院红砖教学楼群。每扇教室窗均具深凹立体窗台与暗框格栅；“博观楼”主入口围合于 L 形采光内院中，以三层蓝色玻璃幕墙、六索斜拉玻璃大雨棚、金字招牌与红联大门构成标志性学院入口。',
        specs: [
          { label: '建筑层数', value: '4 层（高约 16.2 米）' },
          { label: '核心楼名', value: '博观楼（西翼）' },
          { label: '外立面特征', value: '3D 凹窗红砖 + 斜拉玻璃雨棚' },
          { label: '屋顶节能', value: '蓝色光伏太阳能阵列' }
        ],
        labelPos: new THREE.Vector3(-76, 21.5, 66),
        focusPos: new THREE.Vector3(-76, 8.2, 99),
        focusTarget: new THREE.Vector3(-78, 8.5, 73)
      });

      // ----- 6B. 东侧教学楼群：知新楼与知行楼群 -----
      var eastGroup = new THREE.Group();
      var eb = createBoxBatcher(5.2);

      addArticulatedAcademicWing(eb, 48, 16, 14.5, 114, 4);
      // 东侧南翼（知新楼，左侧预留 10m 实心红砖题字墙 + 通高暗色楼梯间）
      addArticulatedAcademicWing(eb, 83, 66, 62, 14.5, 4, {
        skipBay: function (alongX, sign, coord) {
          return alongX && sign === 1 && coord < 65;
        }
      });
      addArticulatedAcademicWing(eb, 83, 18, 62, 14.5, 4);
      addArticulatedAcademicWing(eb, 83, -32, 62, 14.5, 4);

      // 南端内角 2 层米黄石材附楼（实景图 5 拱桥后方低矮米白体块 + 航拍图 2 右前角特征！）
      eb.add('sandstone', 12.2, 8.4, 12.2, 42.5, 4.2, 72.5);
      eb.add('concreteLight', 12.8, 0.45, 12.8, 42.5, 8.55, 72.5);
      for (var sr = -3.6; sr <= 3.6; sr += 1.8) {
        eb.add('darkMetal', 0.48, 5.4, 0.35, 42.5 + sr, 4.3, 78.62);
      }

      // === 实景图 5 英雄细节：知新楼左侧厚实红砖竖排金字墙 + 深凹暗色通高楼梯间 ===
      eb.add('brick', 10.6, roofH, 1.0, 56.5, roofH / 2, 73.15);
      eb.add('darkMetal', 3.4, roofH - 1.2, 0.65, 63.4, roofH / 2 + 0.1, 72.85);
      eb.add('glassDark', 2.8, roofH - 1.8, 0.45, 63.4, roofH / 2 + 0.1, 72.92);
      // 底层白色架空柱廊
      for (var zc = 66.5; zc <= 112; zc += 5.5) {
        eb.add('concreteLight', 0.85, 4.3, 0.85, zc, 2.15, 73.3);
      }
      eb.buildInto(eastGroup, mats);

      // 附楼上的中式镂空石材花窗（联网实拍图查证的知新楼转角细节）
      makeBox(2.6, 2.6, 0.25, mats.lattice, 42.5, 5.6, 78.65, eastGroup);
      makeBox(2.6, 2.6, 0.25, mats.lattice, 36.35, 5.6, 72.5, eastGroup);

      // 知新楼实心红砖正面与西面竖排金色 “知新楼”（完美呼应图 5 拱桥构图！）
      makeSignPlane(2.4, 8.2, {
        text: '知新楼',
        vertical: true,
        bg: 'transparent',
        color: '#f2c968',
        fontSize: 78,
        shadow: true,
        metallic: true
      }, 55.6, 10.2, 73.72, 0, eastGroup);

      // 东侧中翼外端挂 “知行楼” 实拍楼名牌
      makeSignPlane(2.2, 7.6, {
        text: '知行楼',
        vertical: true,
        bg: 'transparent',
        color: '#f2c968',
        fontSize: 72,
        shadow: true,
        metallic: true
      }, 40.6, 11.2, 18, -Math.PI / 2, eastGroup);

      // 屋顶蓝色光伏太阳能板
      addRooftopSolar(eastGroup, 48, roofH, 63, 11.2, 18);
      addRooftopSolar(eastGroup, 48, roofH, 41, 11.2, 15);
      makeBox(48, 0.16, 28, mats.grass, 83, 0.08, 42, eastGroup).castShadow = false;
      makeBox(48, 0.16, 28, mats.grass, 83, 0.08, -7, eastGroup).castShadow = false;

      registerBuilding(eastGroup, {
        id: 'zhixin',
        name: '知新楼与知行楼（东侧教学楼群）',
        category: '核心教学区',
        desc: '与西侧对称的东侧清华学院风红砖教学群，涵盖知新楼、知行楼等核心教学楼。知新楼紧邻碧水景观湖与汉白玉拱桥，配二层米黄石材镂空花窗转角附楼、实心红砖竖排金字墙、深凹通高楼梯间与底层白石柱廊。',
        specs: [
          { label: '核心楼名', value: '知新楼 · 知行楼' },
          { label: '建筑层数', value: '4 层红砖 + 2 层米白附楼' },
          { label: '立面亮点', value: '镂空花窗 + 深凹通高楼梯间' },
          { label: '毗邻景点', value: '汉白玉拱桥 · 百米校园花道' }
        ],
        labelPos: new THREE.Vector3(76, 21.5, 66),
        focusPos: new THREE.Vector3(60, 10.5, 102),
        focusTarget: new THREE.Vector3(64, 8.2, 72)
      });
    }

    // =========================================================================
    // 7. 西北区 · 餐厅（1:1 还原实景图 1：9 根律动外凸红砖扶壁柱 + 镂空窗端翼 + 玻璃幕墙转角 + 三角架幼树）
    // =========================================================================
    function buildCafeteria() {
      var g = new THREE.Group();
      g.position.set(-82, 0, -92);
      var b = createBoxBatcher(4.6);

      var W = 68, H = 13.8, D = 24;
      // 主体退进玻璃内核（供所有开间真凹窗使用）
      b.add('glass', W - 1.2, H - 1.0, D - 1.2, 0, H / 2 - 0.1, 0);
      // 屋顶防水底面与四周女儿墙
      b.add('roofDeck', W - 0.8, 0.4, D - 0.8, 0, H - 0.2, 0);
      b.add('brick', W, H, 0.7, 0, H / 2, -D / 2 + 0.35);

      // 中段主立面（x: -22 ~ +22）：9 根厚重高出屋面的外凸竖向红砖扶壁柱（完全吻合实景图 1 比例！）
      var midSpan = 44;
      var pierCount = 9;
      var step = midSpan / (pierCount - 1);

      // 中段层间红砖墙板与一层白色通长水平挑檐（图 1 极醒目白腰线）
      b.add('brick', midSpan + 2, 1.35, 0.65, 0, 5.1, D / 2 - 0.3);
      b.add('brick', midSpan + 2, 1.25, 0.65, 0, 9.25, D / 2 - 0.3);
      b.add('brick', midSpan + 2, 1.35, 0.65, 0, H - 0.65, D / 2 - 0.3);
      b.add('concreteLight', midSpan + 2.4, 0.48, 1.45, 0, 4.42, D / 2 + 0.45);

      for (var i = 0; i < pierCount; i++) {
        var px = -midSpan / 2 + i * step;
        // 扶壁柱高出屋面 1.05m，形成图 1 城垛状天际线
        b.add('brick', 1.65, H + 1.05, 2.25, px, (H + 1.05) / 2, D / 2 + 0.62);
        b.add('concreteLight', 1.78, 0.22, 2.38, px, H + 1.12, D / 2 + 0.62);

        // 相邻扶壁柱之间：2、3层双联窄长凹窗 + 中间装饰砖肋，1层宽大餐厅落地窗
        if (i < pierCount - 1) {
          var mx = px + step / 2;
          // 2-3 层中央红砖竖肋与窗间小窗垛（形成实景图 1 的双窄竖窗节奏！）
          b.add('brick', 0.95, 8.6, 0.72, mx, 9.2, D / 2 - 0.15);
          b.add('darkMetal', 0.12, 3.0, 0.16, mx - 1.15, 7.15, D / 2 - 0.42);
          b.add('darkMetal', 0.12, 3.0, 0.16, mx + 1.15, 7.15, D / 2 - 0.42);
          b.add('darkMetal', 0.12, 3.0, 0.16, mx - 1.15, 11.2, D / 2 - 0.42);
          b.add('darkMetal', 0.12, 3.0, 0.16, mx + 1.15, 11.2, D / 2 - 0.42);
          // 1 层窗框横竖梃
          b.add('darkMetal', 0.12, 3.8, 0.18, mx, 2.1, D / 2 - 0.42);
        }
      }

      // 左右两端向外微凸的现代端头体量（各 12m 宽：红砖镂空方窗段 + 转角通高蓝玻璃幕墙，1:1 还原图 1 左右两侧！）
      [-1, 1].forEach(function (side) {
        var innerX = side * (midSpan / 2 + 3.6);
        var outerX = side * (midSpan / 2 + 9.2);
        // 内侧厚重红砖体块
        b.add('brick', 6.4, H + 0.55, D + 1.4, innerX, (H + 0.55) / 2, 0.55);
        b.add('concreteLight', 6.6, 0.24, D + 1.6, innerX, H + 0.62, 0.55);
        // 外侧通高蓝玻璃幕墙转角（带金属框架）
        b.add('glass', 5.8, H - 0.8, 12.0, outerX, (H - 0.8) / 2 + 0.25, 6.2);
        b.add('brick', 6.2, 0.9, 12.6, outerX, H - 0.2, 6.2);
        b.add('brick', 6.2, H + 0.3, 12.0, outerX, (H + 0.3) / 2, -6.0);
        // 玻璃幕墙细密金属框格
        for (var gy = 3.8; gy < H - 1; gy += 3.6) {
          b.add('darkMetal', 6.0, 0.14, 0.2, outerX, gy, 12.25);
          b.add('darkMetal', 0.2, 0.14, 12.2, outerX + side * 2.95, gy, 6.2);
        }
        b.add('darkMetal', 0.16, H - 0.8, 0.22, outerX, (H - 0.8) / 2 + 0.25, 12.25);
      });

      b.buildInto(g, mats);

      // 端头红砖墙面上下两层大方形石材镂空花窗（实景图 1 左右端翼极清晰细节）
      [-25.6, 25.6].forEach(function (lx) {
        makeBox(3.4, 3.0, 0.32, mats.lattice, lx, 10.6, D / 2 + 1.25, g);
        makeBox(3.4, 3.0, 0.32, mats.lattice, lx, 6.4, D / 2 + 1.25, g);
        makeBox(3.4, 3.4, 0.32, mats.glassDark, lx, 1.9, D / 2 + 1.22, g);
      });

      // 右端红砖实墙竖排金色标识（还原图 1 右侧端墙竖字）
      makeSignPlane(1.7, 6.4, {
        text: '第一餐厅',
        vertical: true,
        bg: 'transparent',
        color: '#f3cb6a',
        fontSize: 54,
        shadow: true,
        metallic: true
      }, 28.1, 8.2, D / 2 + 1.28, 0, g);

      // 餐厅门前真实实拍前景细节：刷白树干的修长幼树 + 三角木支架 + 白色弯头路灯 + 双联绿垃圾桶（图 1 灵魂氛围！）
      [-24, -14, -4, 6, 16, 26].forEach(function (tx, idx) {
        var tz = D / 2 + 6.4 + (idx % 2) * 1.6;
        // 刷白下段树干
        var lowerT = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.5, 8), mats.whiteBark);
        lowerT.position.set(tx, 0.75, tz);
        lowerT.castShadow = true;
        g.add(lowerT);
        // 修长上段树干与轻盈枝冠
        var upperT = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 6.8, 8), mats.treeTrunk);
        upperT.position.set(tx, 4.9, tz);
        upperT.castShadow = true;
        g.add(upperT);
        var twig = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mats.foliage2);
        twig.scale.set(0.85, 1.45, 0.85);
        twig.position.set(tx, 7.2, tz);
        g.add(twig);
        // 三根木质三角防风支撑架（实景图 1 极具真实感的小细节！）
        for (var k = 0; k < 3; k++) {
          var ang = (k / 3) * Math.PI * 2;
          var stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 3.2, 6), mats.woodStake);
          stake.position.set(tx + Math.cos(ang) * 0.62, 1.45, tz + Math.sin(ang) * 0.62);
          stake.rotation.z = Math.cos(ang) * 0.36;
          stake.rotation.x = -Math.sin(ang) * 0.36;
          g.add(stake);
        }
      });

      // 餐厅门前白色现代单臂路灯与绿色双联分类垃圾桶
      [-18, -2, 14].forEach(function (lx) {
        makeBox(0.14, 5.4, 0.14, mats.lampPole, lx, 2.7, D / 2 + 9.2, g);
        makeBox(1.1, 0.1, 0.1, mats.lampPole, lx + 0.5, 5.35, D / 2 + 9.2, g);
        makeBox(0.45, 0.12, 0.22, mats.lampBulb, lx + 1.0, 5.42, D / 2 + 9.2, g);
      });
      makeBox(0.82, 1.15, 0.72, mats.foliageDark, 7.8, 0.58, D / 2 + 10.6, g);
      makeBox(0.82, 1.15, 0.72, mats.foliageDark, 8.8, 0.58, D / 2 + 10.6, g);

      registerBuilding(g, {
        id: 'cafeteria',
        name: '省级示范性餐厅（第一餐厅）',
        category: '生活配套',
        desc: '严格对照实拍图构建的三层现代化学生餐厅：中段九根高耸外凸红砖扶壁柱构成强烈节奏感，柱间嵌双联窄长凹窗与一层白色通长水平挑檐，两端以镂空方花窗与通高蓝玻璃幕墙收尾；门前还原了三角支架幼树、白色路灯与双联分类垃圾桶。',
        specs: [
          { label: '建筑尺寸', value: '68 米 × 24 米（3 层）' },
          { label: '核心立面', value: '9 根外凸红砖扶壁柱 + 玻璃转角' },
          { label: '荣誉称号', value: '河北省示范性校园餐厅' },
          { label: '实景细节', value: '白挑檐 · 镂空方窗 · 支架树苗' }
        ],
        labelPos: new THREE.Vector3(-82, 18.5, -92),
        focusPos: new THREE.Vector3(-54, 6.2, -58),
        focusTarget: new THREE.Vector3(-84, 7.0, -90)
      });
    }

    // =========================================================================
    // 8. 东北区 · 阳光体育馆（1:1 还原实景图 4 & 航拍图 2 右上角：精准牌匾“阳光体育馆”！）
    // =========================================================================
    function buildSportsHall() {
      var g = new THREE.Group();
      g.position.set(86, 0, -94);
      var b = createBoxBatcher(4.8);

      var W = 68, H = 18.6, D = 40;

      // 场馆内核与深凹全通高蓝玻璃幕墙
      b.add('concreteLight', W - 5, H - 1.4, D - 5, 0, (H - 1.4) / 2, 0);
      b.add('glass', 44.0, H - 2.2, 0.5, 0, (H - 2.2) / 2 + 0.3, D / 2 - 2.2);
      b.add('glass', 44.0, H - 2.2, 0.5, 0, (H - 2.2) / 2 + 0.3, -D / 2 + 2.2);
      // 玻璃幕墙细密深色竖梃与横梁（真实幕墙分割感）
      for (var gx = -20.5; gx <= 20.5; gx += 1.64) {
        b.add('darkMetal', 0.09, H - 2.4, 0.16, gx, (H - 2.4) / 2 + 0.4, D / 2 - 1.9);
      }
      for (var gy = 4.2; gy <= H - 2.2; gy += 3.1) {
        b.add('darkMetal', 44.2, 0.12, 0.16, 0, gy, D / 2 - 1.9);
      }

      // 标志性“巨型深灰悬挑大平顶屋盖”（厚檐 + 顶部浅灰收边 + 檐底斜向收分吊顶与高窗带）
      b.add('roofDark', W + 11, 1.55, D + 9, 0, H + 0.72, 0);
      b.add('concreteGrey', W + 12.2, 0.52, D + 10.2, 0, H + 1.65, 0);
      // 屋檐下高窗采光格栅带（图 4 挑檐下方的一排灰白高窗）
      for (var clx = -26; clx <= 26; clx += 5.2) {
        b.add('concreteGrey', 3.8, 1.25, 0.4, clx, H - 1.15, D / 2 - 1.5);
      }

      // 8 根挺拔纤细的白色竖向立面结构柱（从地面直通挑檐，完美复刻图 4！）
      for (var c = 0; c < 8; c++) {
        var cx = -19.25 + (38.5 * c) / 7;
        b.add('concreteLight', 0.72, H - 0.8, 1.35, cx, (H - 0.8) / 2, D / 2 - 1.35);
      }

      // 1-2 层中央台阶两侧的白色水平遮阳百叶格栅（图 4 极清晰横向线条！）
      [-12.6, 12.6].forEach(function (bx) {
        for (var ly = 4.2; ly <= 7.1; ly += 0.48) {
          b.add('concreteLight', 11.4, 0.13, 0.62, bx, ly, D / 2 - 1.0);
        }
      });

      // 左右两侧对称外凸的实心暖红砖翼楼体块（内侧 3 条深邃暗色竖缝，外侧上下两方镂空花窗！）
      [-26.6, 26.6].forEach(function (wx) {
        var wingW = 16.8, wingH = 11.2, wingD = 7.4;
        b.add('brick', wingW, wingH, wingD, wx, wingH / 2, D / 2 + 1.4);
        b.add('concreteLight', wingW + 0.25, 0.36, wingD + 0.25, wx, wingH + 0.16, D / 2 + 1.4);

        var innerSign = wx < 0 ? 1 : -1;
        // 3 条深凹竖向窄缝（真实凹槽黑影效果）
        for (var k = 0; k < 3; k++) {
          var sx = wx + innerSign * (1.2 + k * 2.15);
          b.add('blackGranite', 0.96, 7.6, 0.75, sx, 4.1, D / 2 + 4.92);
        }
      });

      // 中央 14 米宽深灰花岗岩礼仪大台阶（18 级真实立体台阶 + 二层平台）
      var stairW = 14.0, stairSteps = 18, stairH = 4.3, stairRun = 9.8;
      for (var st = 0; st < stairSteps; st++) {
        var sy = (st + 1) * (stairH / stairSteps);
        var sz = D / 2 + 0.5 + (stairSteps - st) * (stairRun / stairSteps);
        b.add('roofDark', stairW, sy, stairRun / stairSteps + 0.14, 0, sy / 2, sz);
      }
      b.add('concreteLight', 16.2, stairH, 3.6, 0, stairH / 2, D / 2 - 0.5);
      // 大台阶两侧斜坡米白石材栏板墙
      [-stairW / 2 - 0.36, stairW / 2 + 0.36].forEach(function (rx) {
        b.add('concreteLight', 0.7, 1.45, 11.0, rx, stairH / 2 + 0.65, D / 2 + 5.4, 0.415, 0, 0);
      });

      // 广场辐射状白色石材铺装线条（图 4 前景大广场实景纹路）
      [-18, -9, 9, 18].forEach(function (px) {
        b.add('concreteLight', 0.65, 0.08, 28, px, 0.09, D / 2 + 19);
      });

      // 广场前景两侧青绿色圆弧顶校园宣传展牌（实景图 4 左右前景）
      [-28, 28, 38].forEach(function (bx, idx) {
        var bz = D / 2 + (idx === 2 ? 12.5 : 8.8);
        b.add('tealBoard', 4.6, 2.35, 0.36, bx, 1.55, bz);
        b.add('concreteLight', 3.9, 1.65, 0.42, bx, 1.65, bz);
      });

      b.buildInto(g, mats);

      // 挑檐底部斜收分造型（上宽下窄，贴合图 4 屋盖下缘）
      var soffit = new THREE.Mesh(
        new THREE.CylinderGeometry((W + 10) * 0.70, (W + 4) * 0.64, 1.35, 4),
        mats.roofDark
      );
      soffit.rotation.y = Math.PI / 4;
      soffit.scale.set(1.0, 1.0, (D + 7) / (W + 9));
      soffit.position.set(0, H - 0.62, 0);
      g.add(soffit);

      // 左右红砖翼楼外侧上下各 2 块精致中式镂空石材花窗（实景图 4 清晰细节！）
      [-31.2, 31.2].forEach(function (lx) {
        makeBox(3.1, 3.1, 0.28, mats.lattice, lx, 7.6, D / 2 + 5.15, g);
        makeBox(3.1, 3.1, 0.28, mats.lattice, lx, 3.6, D / 2 + 5.15, g);
      });

      // 二层入口上方精准金色牌匾 “阳光体育馆”（联网检索 + 实景图 4 原名确认！）
      makeSignPlane(11.4, 1.95, {
        text: '阳光体育馆',
        bg: 'transparent',
        color: '#f5cc66',
        fontSize: 72,
        letterSpacing: 10,
        shadow: true,
        metallic: true
      }, 0, 8.25, D / 2 - 0.55, 0, g);

      // 体育馆右侧广场透水植草砖停车带（实景图 4 右下角极真实细节！）
      var gridPad = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 14),
        new THREE.MeshStandardMaterial({ map: grassGridMap, roughness: 0.92 })
      );
      gridPad.rotation.x = -Math.PI / 2;
      gridPad.position.set(28, 0.11, D / 2 + 24);
      gridPad.receiveShadow = true;
      g.add(gridPad);

      // 红砖翼楼角落两棵精致圆球小乔木
      [-23.5, 23.5].forEach(function (sx) {
        var st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8), mats.treeTrunk);
        st.position.set(sx, 0.6, D / 2 + 6.8);
        g.add(st);
        var sc = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), mats.foliageDark);
        sc.position.set(sx, 2.0, D / 2 + 6.8);
        sc.castShadow = true;
        g.add(sc);
      });

      registerBuilding(g, {
        id: 'gym',
        name: '阳光体育馆（综合文体场馆）',
        category: '文体场馆',
        desc: '严格对照实景图 4 与联网资料还原的东北区地标“阳光体育馆”：深灰色巨型悬挑平屋顶气势恢宏，八根纤细白色结构柱贯穿全高蓝玻璃幕墙，中央 14 米宽花岗岩礼仪大台阶直引二层“阳光体育馆”大厅，两侧红砖翼楼雕刻三竖缝与双层中式镂空花窗。',
        specs: [
          { label: '官方名称', value: '阳光体育馆' },
          { label: '建筑跨度', value: '79 米 × 49 米（含大挑檐）' },
          { label: '标志构件', value: '18 级大台阶 · 红砖三竖缝 · 镂空花窗' },
          { label: '广场细节', value: '辐射石材线 · 透水植草砖 · 青绿展板' }
        ],
        labelPos: new THREE.Vector3(86, 24.5, -94),
        focusPos: new THREE.Vector3(86, 6.8, -32),
        focusTarget: new THREE.Vector3(86, 9.2, -88)
      });
    }

    // =========================================================================
    // 9. 北侧实验楼群 & 东侧 7 层真实凹阳台学生公寓群（还原图 2 后景 & 图 7 背景高层宿舍）
    // =========================================================================
    function buildNorthDormsAndBuildings() {
      var g = new THREE.Group();
      var nb = createBoxBatcher(5.0);

      // 钟楼后方对称两栋 4 层真凹窗红砖科技实验楼 / 力真图书馆（航拍图 2 中后部）
      addArticulatedAcademicWing(nb, -28, -96, 42, 16, 4);
      addArticulatedAcademicWing(nb, 30, -96, 42, 16, 4);

      // 东侧 3 栋 7 层暖赭黄 + 砖红高层学生公寓（1:1 还原校园花道图 7 背景中高耸的真实公寓立面！）
      var dormZs = [44, -4, -52];
      var dormFloors = 7;
      var dFloorH = 3.25;
      var dTotalH = dormFloors * dFloorH;

      dormZs.forEach(function (dz) {
        var dx = 148, dW = 16.5, dL = 36;
        // 内退暗玻璃内核
        nb.add('glassDark', dW - 1.1, dTotalH - 0.8, dL - 1.1, dx, dTotalH / 2, dz);
        // 顶部屋面与砖红压顶
        nb.add('roofDeck', dW - 0.6, 0.35, dL - 0.6, dx, dTotalH - 0.2, dz);
        nb.add('dormSalmon', dW + 0.3, 0.95, dL + 0.3, dx, dTotalH + 0.35, dz);
        // 东西山墙与两侧砖红竖向框架
        nb.add('dormSalmon', dW, dTotalH, 1.4, dx, dTotalH / 2, dz + dL / 2 - 0.7);
        nb.add('dormSalmon', dW, dTotalH, 1.4, dx, dTotalH / 2, dz - dL / 2 + 0.7);

        // 面朝花道的西立面与东立面：交替暖赭黄墙垛、砖红竖框架、深凹阳台与浅灰百叶空调井（还原图 7 背景！）
        [-1, 1].forEach(function (side) {
          var fx = dx + side * (dW / 2 - 0.32);
          for (var f = 0; f < dormFloors; f++) {
            var y0 = f * dFloorH;
            nb.add('dormYellow', 0.62, 0.95, dL - 2.4, fx, y0 + 0.48, dz);
            nb.add('concreteLight', 0.76, 0.16, dL - 2.2, fx + side * 0.08, y0 + 0.98, dz);
          }
          // 竖向砖红与暖黄分户墙柱 + 灰百叶空调设备井
          for (var k = 0; k <= 6; k++) {
            var pz = dz - dL / 2 + 1.8 + k * ((dL - 3.6) / 6);
            var matKey = (k === 0 || k === 3 || k === 6) ? 'dormSalmon' : 'dormYellow';
            nb.add(matKey, 0.78, dTotalH, 1.35, fx + side * 0.06, dTotalH / 2, pz);
            if (k === 2 || k === 5) {
              // 灰色竖百叶设备井（图 7 中段可见的灰色百叶栏）
              nb.add('concreteGrey', 0.35, dTotalH - 1.5, 0.95, fx + side * 0.38, dTotalH / 2, pz - 1.2);
            }
          }
        });
      });

      nb.buildInto(g, mats);

      dormZs.forEach(function (dz) {
        addRooftopSolar(g, 148, dTotalH + 0.4, dz, 11.5, 22);
      });

      registerBuilding(g, {
        id: 'dorms',
        name: '科技实验楼与高层学生公寓群',
        category: '实验与生活区',
        desc: '北侧坐落于钟楼之后的四层红砖科技实验楼与阅览空间；东侧紧邻百米校园花道矗立多栋七层暖赭黄与陶土砖红学生公寓，配深凹阳台、灰色竖百叶空调井与屋顶太阳能热水阵列。',
        specs: [
          { label: '实验楼群', value: '4 层 3D 凹窗红砖楼' },
          { label: '学生公寓', value: '7 层暖黄砖红现代化公寓' },
          { label: '宿舍配置', value: '独立阳台 · 空调 · 采暖 · 直饮水' },
          { label: '毗邻景点', value: '百米校园花道正后方' }
        ],
        labelPos: new THREE.Vector3(148, 27.5, -4),
        focusPos: new THREE.Vector3(106, 22, 36),
        focusTarget: new THREE.Vector3(146, 13, -4)
      });
    }

    // =========================================================================
    // 10. 东侧 · 校园花道（1:1 还原实景图 7：红瓦压顶矮墙 + 弧顶铁艺花栅 + 多层次玫红/深红/粉红蔷薇花瀑 + 冬青球 + 青白现代路灯）
    // =========================================================================
    function buildRoseFlowerCorridor() {
      var g = new THREE.Group();
      g.position.set(127.6, 0, 10);

      var length = 122;
      var fb = createBoxBatcher(3.5);
      // 底层白色粉刷矮墙 + 传统红瓦坡顶压檐（图 7 最左侧可见红瓦小坡顶与白墙！）
      fb.add('concreteLight', 0.52, 0.92, length, 0.25, 0.46, 0);
      fb.add('brick', 0.72, 0.22, length, 0.25, 1.0, 0);

      // 深古铜色上端向外弯曲的防攀爬铁艺栅栏（图 7 顶部标志性弧弯铁艺尖刺！）
      for (var fz = -length / 2; fz <= length / 2; fz += 1.5) {
        fb.add('darkMetal', 0.08, 2.25, 0.08, 0.22, 2.15, fz);
        // 顶部向花道侧优雅外弯的弧形铁艺挑尖
        fb.add('darkMetal', 0.58, 0.08, 0.08, -0.02, 3.35, fz, 0, 0, -0.58);
      }
      fb.add('darkMetal', 0.1, 0.1, length, 0.22, 2.95, 0);
      fb.add('darkMetal', 0.1, 0.1, length, 0.22, 1.85, 0);

      // 细长草坪边带 + 精准落在人行道外侧道牙上的白色现代路灯（带图 7 特色的青绿背板 LED 灯头！）
      fb.add('grass', 1.65, 0.18, length, -0.75, 0.09, 0);
      for (var lz = -52; lz <= 52; lz += 17) {
        fb.add('lampPole', 0.16, 6.2, 0.16, -5.4, 3.1, lz);
        fb.add('lampPole', 1.55, 0.1, 0.1, -6.05, 5.95, lz, 0, 0, 0.22);
        fb.add('tealBoard', 0.62, 0.1, 0.24, -6.75, 6.18, lz, 0, 0, 0.22);
        fb.add('lampBulb', 0.55, 0.1, 0.2, -6.72, 6.08, lz, 0, 0, 0.22);
      }
      fb.buildInto(g, mats);

      // 茂密层次感攀缘藤蔓绿墙基底（深绿+中绿双层实例化，打破生硬几何感）
      var dummy = new THREE.Object3D();
      var seed = 202607;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }

      var vineGeo = new THREE.DodecahedronGeometry(0.95, 1);
      [mats.foliageDark, mats.foliage1].forEach(function (fMat, layerIdx) {
        var count = 170;
        var inst = new THREE.InstancedMesh(vineGeo, fMat, count);
        inst.castShadow = true;
        inst.receiveShadow = true;
        for (var i = 0; i < count; i++) {
          var tz = -length / 2 + (length * i) / count + (rand() - 0.5) * 0.9;
          var ty = 0.85 + rand() * 2.15;
          var tx = -0.22 - layerIdx * 0.32 - rand() * 0.72;
          dummy.position.set(tx, ty, tz);
          dummy.scale.set(0.75 + rand() * 0.55, 0.75 + rand() * 0.55, 0.95 + rand() * 0.65);
          dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        g.add(inst);
      });

      // 怒放的五色蔷薇与月季花团（深红、洋红、玫红、桃粉、珊瑚粉 — 高度还原图 7 绚丽花瀑！）
      var rosePalette = [0xc2144e, 0xdc1860, 0xec2e75, 0xf26498, 0xf48b9c];
      var roseGeo = new THREE.DodecahedronGeometry(0.32, 0);
      rosePalette.forEach(function (hex, cIdx) {
        var rMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62 });
        var count = 230;
        var inst = new THREE.InstancedMesh(roseGeo, rMat, count);
        for (var j = 0; j < count; j++) {
          var rz = -length / 2 + rand() * length;
          var ry = 0.75 + rand() * 2.38;
          var rx = -0.68 - rand() * 1.05;
          dummy.position.set(rx, ry, rz);
          var sc = (cIdx === 0 ? 0.85 : 0.6) + rand() * 0.78;
          dummy.scale.set(sc, sc * 0.85, sc * 1.15);
          dummy.rotation.set(rand() * 6, rand() * 6, rand() * 6);
          dummy.updateMatrix();
          inst.setMatrixAt(j, dummy.matrix);
        }
        g.add(inst);
      });

      // 花墙脚下整齐排列的修剪圆球形冬青绿篱（图 7 步道边经典排队绿球）
      var boxGeo = new THREE.SphereGeometry(0.68, 14, 12);
      var bushCount = 46;
      var bushInst = new THREE.InstancedMesh(boxGeo, mats.foliage2, bushCount);
      bushInst.castShadow = true;
      bushInst.receiveShadow = true;
      for (var bi = 0; bi < bushCount; bi++) {
        var bz = -length / 2 + 1.8 + (bi * (length - 3.6)) / (bushCount - 1);
        dummy.position.set(-1.32, 0.62, bz);
        dummy.scale.set(0.95, 0.85, 0.95);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bushInst.setMatrixAt(bi, dummy.matrix);
      }
      g.add(bushInst);

      registerBuilding(g, {
        id: 'flowers',
        name: '校园花道（百米蔷薇月季花墙）',
        category: '网红打卡景点',
        desc: '1:1 还原实景图 7 浪漫景观：百余米红瓦白墙配外弯弧顶铁艺花栅，绵延绽放五色攀缘蔷薇与月季花瀑；步道边整齐列植圆球形冬青绿篱，一侧为洁净浅灰石板道与青白现代路灯，抬头即见暖黄砖红高层学生公寓。',
        specs: [
          { label: '花廊长度', value: '约 122 米' },
          { label: '护栏特色', value: '红瓦矮墙 + 弧顶铁艺花栅' },
          { label: '花墙花色', value: '深红 / 玫红 / 洋红 / 桃粉' },
          { label: '毗邻建筑', value: '知新楼东侧 · 高层学生公寓' }
        ],
        labelPos: new THREE.Vector3(124, 6.5, 16),
        focusPos: new THREE.Vector3(122.0, 2.8, 48),
        focusTarget: new THREE.Vector3(130.5, 4.4, -2)
      });
    }

    // =========================================================================
    // 11. 西翼 · 400 米标准操场、黄灰看台（含红色主席台与三旗杆）及 4 片红绿篮球场
    // =========================================================================
    function buildAthleticField() {
      var g = new THREE.Group();
      g.position.set(-174, 0, 12);

      var field = new THREE.Mesh(
        new THREE.PlaneGeometry(86, 134),
        new THREE.MeshStandardMaterial({ map: stadiumMap, roughness: 0.88 })
      );
      field.rotation.x = -Math.PI / 2;
      field.position.y = 0.08;
      field.receiveShadow = true;
      g.add(field);

      // 3D 白色足球门
      [-34.5, 34.5].forEach(function (gz) {
        var goal = new THREE.Group();
        goal.position.set(0, 0, gz);
        makeBox(0.14, 2.5, 0.14, mats.concreteLight, -3.7, 1.25, 0, goal);
        makeBox(0.14, 2.5, 0.14, mats.concreteLight, 3.7, 1.25, 0, goal);
        makeBox(7.55, 0.14, 0.14, mats.concreteLight, 0, 2.5, 0, goal);
        var net = new THREE.Mesh(
          new THREE.PlaneGeometry(7.4, 2.5),
          new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
        );
        net.position.set(0, 1.25, gz > 0 ? 1.35 : -1.35);
        goal.add(net);
        g.add(goal);
      });

      // 西侧观众看台与红色主席台（还原联网航拍图中黄灰看台 + 红色中央主席台！）
      var sb = createBoxBatcher(4.0);
      var sx = -48.5;
      for (var r = 0; r < 7; r++) {
        var rowMat = (r % 2 === 0) ? 'concreteGrey' : 'dormYellow';
        sb.add(rowMat, 1.25, 0.55 * (r + 1), 62, sx + 3.6 - r * 1.12, (0.55 * (r + 1)) / 2, 0);
      }
      // 中央红色主席台背景墙
      sb.add('brick', 2.2, 6.8, 62, sx - 4.2, 3.4, 0);
      sb.add('redAccent', 0.45, 5.2, 16, sx - 2.9, 3.2, 0);
      // 白色悬挑弧形看台顶棚
      sb.add('concreteLight', 11.8, 0.45, 64, sx + 0.5, 8.0, 0, 0, 0, -0.09);
      for (var sp = -28; sp <= 28; sp += 14) {
        sb.add('silverMetal', 0.45, 8.0, 0.45, sx - 2.8, 4.0, sp);
      }
      sb.buildInto(g, mats);

      makeSignPlane(22, 1.5, {
        text: '强健体魄  志存高远  拼搏进取',
        bg: '#b52222',
        color: '#ffe599',
        fontSize: 44
      }, sx + 4.8, 8.2, 0, Math.PI / 2, g);

      // 操场北侧 4 片红绿标准室外篮球场
      var courtGroup = new THREE.Group();
      courtGroup.position.set(0, 0, -96);
      makeBox(84, 0.12, 42, mats.sidewalk, 0, 0.04, 0, courtGroup).castShadow = false;
      for (var c = 0; c < 4; c++) {
        var cx = -30 + c * 20;
        var court = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 30),
          new THREE.MeshStandardMaterial({ map: bballMap, roughness: 0.85 })
        );
        court.rotation.x = -Math.PI / 2;
        court.position.set(cx, 0.13, 0);
        court.receiveShadow = true;
        courtGroup.add(court);

        [-13.8, 13.8].forEach(function (hz) {
          makeBox(0.22, 3.4, 0.22, mats.darkMetal, cx, 1.7, hz, courtGroup);
          makeBox(1.8, 1.1, 0.08, mats.concreteLight, cx, 3.3, hz + (hz > 0 ? -0.9 : 0.9), courtGroup);
        });
      }
      g.add(courtGroup);

      registerBuilding(g, {
        id: 'stadium',
        name: '400 米标准塑胶操场与室外球场',
        category: '室外运动区',
        desc: '位于校园西翼的标准化体育运动场，配备 400 米 8 道塑胶跑道、条纹绿茵足球场、黄灰阶梯式悬挑雨棚观众看台与红色中央主席台，北侧毗邻四片红绿撞色标准室外篮球场。',
        specs: [
          { label: '田径跑道', value: '400 米 8 道塑胶跑道' },
          { label: '球场配置', value: '标准足球场 + 4 篮球场' },
          { label: '观众看台', value: '黄灰阶梯看台 + 悬挑顶棚' },
          { label: '所在区域', value: '校园西侧运动专区' }
        ],
        labelPos: new THREE.Vector3(-174, 14, 12),
        focusPos: new THREE.Vector3(-114, 44, 84),
        focusTarget: new THREE.Vector3(-174, 2, 0)
      });
    }

    // =========================================================================
    // 12. 写实多层次有机乔木群（4 瓣自然不规则树冠 + 树干分枝）与夜景景观路灯
    // =========================================================================
    function buildRealisticTreesAndLights() {
      var vegGroup = new THREE.Group();
      vegGroup.name = 'Campus_Organic_Trees_And_Lights';

      var treeCoords = [];
      // 1. 中轴广场双排整齐绿荫大道（还原航拍图 2 浓密绿轴）
      for (var z = -36; z <= 52; z += 7.4) {
        treeCoords.push({ x: -21.2, z: z, s: 1.08 });
        treeCoords.push({ x: -27.4, z: z, s: 0.98 });
        treeCoords.push({ x: 21.2, z: z, s: 1.08 });
        treeCoords.push({ x: 27.4, z: z, s: 0.98 });
      }
      // 2. 校门外大道两侧茂密行道树（航拍图 2 底部茂密绿树）
      for (var x = -140; x <= 140; x += 12.5) {
        if (Math.abs(x) < 28) continue;
        treeCoords.push({ x: x, z: 121.5, s: 1.18 });
        treeCoords.push({ x: x, z: 145, s: 1.15 });
      }
      // 3. 东西教学楼南侧迎宾大树与内庭院绿化
      [-108, -96, -84, -64, -52, 52, 64, 84, 96, 108].forEach(function (tx) {
        treeCoords.push({ x: tx, z: 85, s: 1.12 });
      });
      [-94, -82, -70, 70, 82, 94].forEach(function (tx) {
        treeCoords.push({ x: tx, z: 42, s: 0.92 });
        treeCoords.push({ x: tx, z: -7, s: 0.92 });
      });
      // 4. 景观湖与拱桥周边垂柳/风景树（贴合图 5 拱桥左右绿树）
      [-31, -24, -10, 32, 37].forEach(function (wx) {
        treeCoords.push({ x: wx, z: 62, s: 1.15 });
      });
      [34, 41].forEach(function (wx) {
        treeCoords.push({ x: wx, z: 82, s: 1.05 });
      });
      // 5. 体育馆外围与校园北/西/东防风生态林带
      for (var bx = -222; bx <= 172; bx += 14) {
        treeCoords.push({ x: bx, z: -146, s: 1.28 });
      }
      for (var wz = -126; wz <= 102; wz += 16) {
        treeCoords.push({ x: -228, z: wz, s: 1.22 });
        treeCoords.push({ x: 170, z: wz, s: 1.16 });
      }

      var count = treeCoords.length;
      var trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 8);
      var lobeGeo = new THREE.IcosahedronGeometry(1.85, 1);

      var trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeTrunk, count);
      var lobeDark = new THREE.InstancedMesh(lobeGeo, mats.foliageDark, count);
      var lobeMid1 = new THREE.InstancedMesh(lobeGeo, mats.foliage1, count);
      var lobeMid2 = new THREE.InstancedMesh(lobeGeo, mats.foliage2, count);
      var lobeTop = new THREE.InstancedMesh(lobeGeo, mats.foliage3, count);

      trunkInst.castShadow = true;
      lobeDark.castShadow = true; lobeDark.receiveShadow = true;
      lobeMid1.castShadow = true; lobeMid1.receiveShadow = true;
      lobeMid2.castShadow = true; lobeMid2.receiveShadow = true;
      lobeTop.castShadow = true;

      var dummy = new THREE.Object3D();
      for (var i = 0; i < count; i++) {
        var tc = treeCoords[i];
        var s = tc.s;
        var a = i * 1.9;
        var j = ((i * 53) % 10) * 0.03;

        // 树干
        dummy.position.set(tc.x, 1.6 * s, tc.z);
        dummy.scale.set(s, s, s);
        dummy.rotation.set(0, a, 0);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        // 下层暗绿阴面树冠
        dummy.position.set(tc.x + Math.cos(a) * 0.45 * s, 3.7 * s, tc.z + Math.sin(a) * 0.45 * s);
        dummy.scale.set(1.22 * s, 0.92 * s, 1.18 * s);
        dummy.rotation.set(0.2, a, 0.1);
        dummy.updateMatrix();
        lobeDark.setMatrixAt(i, dummy.matrix);

        // 中层主绿冠（左右错位形成丰满自然轮廓）
        dummy.position.set(tc.x - Math.cos(a) * 0.85 * s, 4.55 * s, tc.z - Math.sin(a) * 0.65 * s);
        dummy.scale.set((1.12 + j) * s, 1.05 * s, (1.05 - j) * s);
        dummy.rotation.set(0.4, a + 1.1, 0.2);
        dummy.updateMatrix();
        lobeMid1.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tc.x + Math.sin(a) * 0.8 * s, 4.75 * s, tc.z - Math.cos(a) * 0.7 * s);
        dummy.scale.set(1.02 * s, 0.98 * s, 1.08 * s);
        dummy.rotation.set(0.1, a + 2.4, 0.3);
        dummy.updateMatrix();
        lobeMid2.setMatrixAt(i, dummy.matrix);

        // 顶部向阳嫩绿冠顶
        dummy.position.set(tc.x + 0.25 * s, 5.75 * s, tc.z + 0.15 * s);
        dummy.scale.set(0.88 * s, 0.82 * s, 0.88 * s);
        dummy.rotation.set(0.3, a + 0.7, 0);
        dummy.updateMatrix();
        lobeTop.setMatrixAt(i, dummy.matrix);
      }

      vegGroup.add(trunkInst, lobeDark, lobeMid1, lobeMid2, lobeTop);

      // 校园中轴与主干道景观路灯
      var lampCoords = [
        [-17, 50], [17, 50], [-17, 26], [17, 26],
        [-17, 2], [17, 2], [-17, -22], [17, -22],
        [-45, 90], [45, 90], [-95, 90], [95, 90],
        [-60, -64], [60, -64]
      ];
      lampCoords.forEach(function (lc, idx) {
        makeBox(0.16, 6.2, 0.16, mats.lampPole, lc[0], 3.1, lc[1], vegGroup);
        var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), mats.lampBulb);
        bulb.position.set(lc[0], 6.42, lc[1]);
        vegGroup.add(bulb);
        if (idx < 8) {
          var pt = new THREE.PointLight(0xffb95e, 0.0, 34, 1.8);
          pt.position.set(lc[0], 6.2, lc[1]);
          vegGroup.add(pt);
          animatables.streetLightPoints.push(pt);
        }
      });

      root.add(vegGroup);
    }

    // 依次构建高写实全校园
    buildEnvironment();
    buildMainGate();
    buildWaterAndBridge();
    buildCentralPlazaAndFountain();
    buildConfuciusAndClockTower();
    buildTeachingClusters();
    buildCafeteria();
    buildSportsHall();
    buildNorthDormsAndBuildings();
    buildRoseFlowerCorridor();
    buildAthleticField();
    buildRealisticTreesAndLights();

    // 实时动态效果（喷泉、红旗、实时钟楼指针、飘云）
    function update(elapsedTime) {
      if (animatables.fountainPoints) {
        var posAttr = animatables.fountainPoints.geometry.attributes.position;
        var arr = posAttr.array;
        var fData = animatables.fountainData;
        for (var i = 0; i < fData.length; i++) {
          var d = fData[i];
          var t = (elapsedTime * d.speed + d.phase) % 1.0;
          var ft = t * 1.48;
          var y = d.vy * ft - 4.9 * ft * ft;
          if (y < 0) y = 0;
          arr[i * 3] = d.sx + d.vx * ft;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = d.sz + d.vz * ft;
        }
        posAttr.needsUpdate = true;
      }

      for (var f = 0; f < animatables.flags.length; f++) {
        var flagObj = animatables.flags[f];
        var p = flagObj.mesh.geometry.attributes.position;
        for (var v = 0; v < p.count; v++) {
          var x = p.getX(v);
          p.setZ(v, Math.sin(x * 2.6 - elapsedTime * 4.8 + flagObj.offset) * 0.16 * (x / 2.6));
        }
        p.needsUpdate = true;
      }

      var now = new Date();
      var mins = now.getMinutes() + now.getSeconds() / 60;
      var hrs = (now.getHours() % 12) + mins / 60;
      var minA = -(mins / 60) * Math.PI * 2;
      var hrA = -(hrs / 12) * Math.PI * 2;
      for (var c = 0; c < animatables.clockHands.length; c++) {
        animatables.clockHands[c].minute.rotation.z = minA;
        animatables.clockHands[c].hour.rotation.z = hrA;
      }

      for (var cl = 0; cl < animatables.clouds.length; cl++) {
        animatables.clouds[cl].position.x += 0.032;
        if (animatables.clouds[cl].position.x > 360) animatables.clouds[cl].position.x = -360;
      }
    }

    return {
      root: root,
      buildingsMeta: buildingsMeta,
      clickableMeshes: clickableMeshes,
      animatables: animatables,
      update: update
    };
  }

  global.buildFuyunCampus = buildFuyunCampus;
})(window);
