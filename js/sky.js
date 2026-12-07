/* =====================================================================
   天空 / 光照 / 环境反射
   —— 自定义渐变天穹 Shader：日晕、地平线暖雾、月亮、星空
   ===================================================================== */
import * as THREE from 'three';

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */`
  uniform vec3  uTop;
  uniform vec3  uMid;
  uniform vec3  uHorizon;
  uniform vec3  uSunColor;
  uniform vec3  uSunDir;
  uniform vec3  uMoonColor;
  uniform vec3  uMoonDir;
  uniform float uGlow;
  uniform float uNight;
  uniform float uStars;
  uniform float uHaze;
  uniform float uTime;
  varying vec3 vDir;

  float hash13(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;

    // 三段渐变：地平线暖色 → 中间层 → 天顶
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.34, y));
    col = mix(col, uTop, smoothstep(0.2, 0.92, y));
    col *= mix(0.62, 1.0, smoothstep(-0.28, 0.02, y));

    // 太阳本体 + 多层光晕
    float sd = max(dot(d, uSunDir), 0.0);
    float disc = smoothstep(0.99972, 0.99993, sd);
    float halo = pow(sd, 1200.0) * 0.7 + pow(sd, 60.0) * 0.24 + pow(sd, 6.0) * 0.08;
    col += uSunColor * (disc * 5.0 + halo) * uGlow;

    // 地平线暖雾带（朝太阳一侧更亮）
    float band = exp(-abs(y) * 16.0);
    col += uHorizon * band * uHaze * 0.42 * (0.25 + 0.75 * pow(sd, 2.0));

    // 月亮
    float md = max(dot(d, uMoonDir), 0.0);
    float moonDisc = smoothstep(0.99955, 0.99978, md);
    col += uMoonColor * (moonDisc * 2.8 + pow(md, 1400.0) * 0.5 + pow(md, 24.0) * 0.06) * uNight;

    // 星空（逐网格随机星点，带闪烁）
    if (uStars > 0.005 && y > -0.03) {
      vec3 gp = d * 260.0;
      vec3 cellp = floor(gp);
      float h = hash13(cellp);
      vec3 jitter = vec3(
        hash13(cellp + 1.3), hash13(cellp + 2.7), hash13(cellp + 4.1)
      ) - 0.5;
      float dist = length(fract(gp) - 0.5 - jitter * 0.55);
      float star = smoothstep(0.13, 0.0, dist) * step(0.92, h);
      float tw = 0.55 + 0.45 * sin(uTime * 2.2 + h * 71.0);
      float bright = star * tw * smoothstep(-0.03, 0.28, y);
      vec3 starCol = mix(vec3(1.0, 0.9, 0.78), vec3(0.7, 0.82, 1.0), hash13(cellp + 9.1));
      col += starCol * bright * 3.0 * uStars;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky({ scene, renderer }) {
  /* ------------------------------------------------------------ 天穹 */
  const uniforms = {
    uTop: { value: new THREE.Color(0x1b2244) },
    uMid: { value: new THREE.Color(0x6b3d55) },
    uHorizon: { value: new THREE.Color(0xf2a35c) },
    uSunColor: { value: new THREE.Color(0xffa257) },
    uSunDir: { value: new THREE.Vector3(-1, 0.16, 0.35).normalize() },
    uMoonColor: { value: new THREE.Color(0xdfe6ff) },
    uMoonDir: { value: new THREE.Vector3(0.55, 0.5, 0.4).normalize() },
    uGlow: { value: 1.0 },
    uNight: { value: 0 },
    uStars: { value: 0 },
    uHaze: { value: 0.55 },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 64, 40), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* ------------------------------------------------------------ 光照 */
  const sun = new THREE.DirectionalLight(0xffb066, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -170; sc.right = 170; sc.top = 170; sc.bottom = -170;
  sc.near = 1; sc.far = 780;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.55;
  sun.target.position.set(24, 0, 6);
  sun.position.set(-220, 40, 80);
  scene.add(sun);
  scene.add(sun.target);

  const moon = new THREE.DirectionalLight(0x9fb4e8, 0.0);
  moon.position.set(180, 190, 140);
  moon.target.position.set(20, 0, 0);
  scene.add(moon);
  scene.add(moon.target);

  const hemi = new THREE.HemisphereLight(0x93b4e8, 0x4a3524, 0.55);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0x6a4a38, 0.45);
  scene.add(ambient);

  /* ------------------------------------------------------------ 环境贴图 */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(36, 48, 28), skyMat);
  envScene.add(envSky);
  let envRT = null;

  function refreshEnv() {
    const next = pmrem.fromScene(envScene, 0.02, 0.1, 120);
    scene.environment = next.texture;
    if (envRT) envRT.dispose();
    envRT = next;
  }
  refreshEnv();

  /* ------------------------------------------------------------ 参数下发 */
  const _sunTarget = new THREE.Vector3(24, 0, 6);

  function apply(p) {
    uniforms.uTop.value.copy(p.top);
    uniforms.uMid.value.copy(p.mid);
    uniforms.uHorizon.value.copy(p.horizon);
    uniforms.uSunColor.value.copy(p.sunColor);
    uniforms.uSunDir.value.copy(p.sunDir).normalize();
    uniforms.uMoonColor.value.copy(p.moonColor);
    uniforms.uMoonDir.value.copy(p.moonDir).normalize();
    uniforms.uGlow.value = p.glow;
    uniforms.uNight.value = p.night;
    uniforms.uStars.value = p.stars;
    uniforms.uHaze.value = p.haze;

    sun.color.copy(p.sunColor);
    sun.intensity = p.sunI;
    sun.position.copy(p.sunDir).normalize().multiplyScalar(300).add(_sunTarget);

    moon.color.copy(p.moonColor);
    moon.intensity = p.moonI;
    moon.position.copy(p.moonDir).normalize().multiplyScalar(300).add(_sunTarget);

    hemi.color.copy(p.hemiSky);
    hemi.groundColor.copy(p.hemiGround);
    hemi.intensity = p.hemiI;
    ambient.intensity = p.ambientI;
  }

  return {
    sky, sun, moon, hemi, ambient, uniforms,
    apply, refreshEnv,
    tick(t) { uniforms.uTime.value = t; },
  };
}
