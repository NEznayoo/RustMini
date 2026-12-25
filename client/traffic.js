import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { height, scale } from '../server/worldGen.js'
import { routes } from './routes.js'

export function roadScene(scene, land, seed, cars) {
  // Interpolate the actual triangles of the ground, including the shoreline.
  const extent = 230 * scale,
    n = Math.round(extent),
    pos = land.attributes.position
  function ground(x, z) {
    const u = (x / extent + 0.5) * n,
      v = (z / extent + 0.5) * n
    const ix = Math.floor(u),
      iz = Math.floor(v),
      a = u - ix,
      b = v - iz,
      i = iz * (n + 1) + ix
    const y = (k) => pos.getY(i + k)
    return a + b <= 1
      ? y(0) * (1 - a - b) + y(1) * a + y(n + 1) * b
      : y(n + 2) * (a + b - 1) + y(1) * (1 - b) + y(n + 1) * (1 - a)
  }
  const asphalt = new T.MeshStandardMaterial({
    roughness: 0.97,
    side: T.DoubleSide,
  })
  asphalt.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 roadUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nroadUV=uv;',
      )
    shader.fragmentShader =
      'varying vec2 roadUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec2 p=roadUV;
      float w=abs(p.x);
      float aa=max(.002,fwidth(p.x));
      vec2 cell=floor(p*32.);
      vec3 h=fract(vec3(cell.xyx)*.1031);h+=dot(h,h.yzx+33.33);float grain=fract((h.x+h.y)*h.z);
      vec3 tar=vec3(.085,.102,.119)+(grain-.5)*.052*(1.-smoothstep(.02,.13,fwidth(p.y)));
      float border=smoothstep(2.28-aa,2.28+aa,w);
      vec3 surface=mix(tar,vec3(.32,.253,.171)*(grain*.23+.88),border);
      float lines=1.-smoothstep(.048-aa,.048+aa,abs(w-2.06));
      float dash=1.-smoothstep(.084-aa,.084+aa,w);
      float gap=max(.002,fwidth(p.y));
      dash*=1.-smoothstep(1.-gap,1.+gap,abs(mod(p.y,4.4)-2.2));
      surface=mix(surface,vec3(.75,.77,.71),lines*.85);
      diffuseColor.rgb=mix(surface,vec3(1.,.61,.10),dash);
    `,
      )
  }
  routes(seed).forEach((line, idx) => {
    const points = [],
      uv = [],
      faces = []
    let dist = 0,
      row = 0
    const cols = 16
    function normal(i) {
      const a = line[i === 0 && !idx ? line.length - 2 : Math.max(0, i - 1)],
        b =
          line[
            i === line.length - 1 && !idx ? 1 : Math.min(line.length - 1, i + 1)
          ]
      const len = Math.hypot(a.x - b.x, a.z - b.z)
      return [(a.z - b.z) / len, (b.x - a.x) / len]
    }
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        len = Math.hypot(dx, dz),
        steps = Math.ceil(len / 0.34)
      const l = normal(i - 1),
        r = normal(i)
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const f = j / steps
        for (let c = 0; c <= cols; c++) {
          const across = 5.6 * (c / cols - 0.5),
            x = a.x + dx * f + across * (l[0] * (1 - f) + r[0] * f),
            z = a.z + dz * f + across * (l[1] * (1 - f) + r[1] * f)
          points.push(x, ground(x, z) + 0.043 + idx * 0.018, z)
          uv.push(across, dist + len * f)
          const k = row * (cols + 1) + c
          if (row && c)
            faces.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
        }
        row++
      }
      dist += len
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    scene.add(new T.Mesh(geo, asphalt))
  })
  cars.forEach((car, i) => {
    const parts = []
    const shade = new T.Mesh(
      new T.PlaneGeometry(4.1, 1.96).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x101a24,
        transparent: true,
        opacity: 0.35,
      }),
    )
    shade.rotation.y = car.a
    shade.position.set(car.x, car.y + 0.03, car.z)
    scene.add(shade)
    function shape(geo, color, x, y, z) {
      const rgb = new T.Color(color)
      const tint = new T.BufferAttribute(
        new Float32Array(geo.attributes.position.count * 3),
        3,
      )
      for (let j = 0; j < tint.count; j++) tint.setXYZ(j, rgb.r, rgb.g, rgb.b)
      geo.setAttribute('color', tint)
      geo.translate(x, y, z)
      parts.push(geo)
    }
    function box(c, x, y, z, w, h, d) {
      shape(new T.BoxGeometry(w, h, d), c, x, y, z)
    }
    const { x, y, z, a, model } = car
    const paint = [0xe6783d, 0x498fa4, 0xe2bb58, 0xb14a49, 0x749572][i % 5],
      dark = 0x29323d
    box(dark, 0, 0.4, 0, 3.98, 0.2, 1.7)
    box(paint, 0, 0.73, 0, 4, 0.58, 1.73)
    const cab = model === 0 ? -0.18 : model === 1 ? -0.3 : 0.53,
      wide = model === 0 ? 2.16 : model === 1 ? 3.14 : 1.37
    box(0x244356, cab, 1.28, 0, wide, 0.61, 1.52)
    box(paint, cab, 1.63, 0, wide + 0.09, 0.14, 1.64)
    for (const dir of [-1, 1]) {
      box(paint, cab + dir * wide * 0.485, 1.3, 0, 0.1, 0.62, 1.61)
      box(paint, cab, 1.31, dir * 0.78, 0.105, 0.62, 0.08)
      box(0xffe6a3, 2.01, 0.8, 0.58 * dir, 0.07, 0.22, 0.38)
      box(0x992d21, -2.015, 0.74, 0.57 * dir, 0.05, 0.22, 0.31)
      box(0x606673, dir * 2.03, 0.47, 0, 0.13, 0.16, 1.83)
      box(0x824530, -1.7, 0.62, 0.87 * dir, 0.47, 0.21, 0.03)
      if (model === 2) box(paint, -1.1, 1.08, dir * 0.8, 1.7, 0.29, 0.12)
      for (const axle of [-1.29, 1.29]) {
        shape(
          new T.CylinderGeometry(0.41, 0.41, 0.26, 14).rotateX(Math.PI / 2),
          dark,
          axle,
          0.4,
          dir * 0.84,
        )
        shape(
          new T.CylinderGeometry(0.21, 0.21, 0.04, 10).rotateX(Math.PI / 2),
          0x9ca7a9,
          axle,
          0.4,
          dir * 0.98,
        )
      }
    }
    if (model === 1) box(paint, -1.21, 1.32, 0, 1.32, 0.62, 1.6)
    if (model === 2) box(0x694732, -1.1, 1.05, 0, 1.64, 0.08, 1.5)
    box(dark, 2.015, 0.74, 0, 0.09, 0.22, 0.66)
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }),
    )
    const cs = Math.cos(a),
      sn = Math.sin(a)
    const slope = (dx, dz) =>
      (height(x + dx, z + dz, seed) - height(x - dx, z - dz, seed)) / 2
    mesh.position.set(x, y + 0.025, z)
    mesh.rotation.set(
      -Math.atan(slope(sn, cs)),
      a,
      Math.atan(slope(cs, -sn)),
      'YXZ',
    )
    shade.rotation.copy(mesh.rotation)
    scene.add(mesh)
  })
}
