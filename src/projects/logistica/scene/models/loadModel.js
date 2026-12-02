import * as THREE from "three";
import { fitModel, overBudget } from "../../domain/models/fitModel.js";
import { entryFor } from "./catalog.js";

// Carregador dos modelos 3D: um modelo-base por url (em cache, inclusive a falha) e clones encaixados
// que compartilham geometria e materiais com ele. Só clearModelCache descarta a geometria dos modelos.
const templates = new Map(); // url -> THREE.Object3D | null (falhou)
const pending = new Map(); // url -> Promise
let loader = null;

// GLTFLoader e o decodificador meshopt só são baixados quando o primeiro modelo é pedido (com url:
// null em todo o catálogo, o app não paga por eles).
const gltfLoader = () =>
  (loader ??= Promise.all([import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/libs/meshopt_decoder.module.js")]).then(
    ([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  ));

export function countTriangles(object) {
  let n = 0;
  object.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    n += Math.floor((g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3);
  });
  return n;
}

// Modelo-base da url, ou null se não carregou (só um aviso no console; o prédio fica em código).
// category: orçamento de triângulos para o aviso em desenvolvimento.
export function loadTemplate(url, category = "building") {
  if (templates.has(url)) return Promise.resolve(templates.get(url));
  if (pending.has(url)) return pending.get(url);
  const promise = gltfLoader()
    .then((l) => l.loadAsync(url))
    .then((gltf) => {
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      if (import.meta.env?.DEV) {
        const triangles = countTriangles(scene);
        if (overBudget(category, triangles)) console.warn(`Modelo acima do orçamento de triângulos (${category}):`, url, triangles);
      }
      return scene;
    })
    .catch(() => {
      console.warn("Modelo não carregou, usando o desenho em código:", url);
      return null;
    })
    .then((template) => {
      if (pending.get(url) === promise) {
        templates.set(url, template);
        pending.delete(url);
      }
      return template;
    });
  pending.set(url, promise);
  return promise;
}

// Síncrono: o modelo-base já carregado, null se falhou, undefined se ainda não chegou.
export const cachedTemplate = (url) => templates.get(url);

// Clone encaixado em target = { length, width, height } (metros), ou null se o encaixe falhar.
export function placeModel(template, entry, target) {
  const box = new THREE.Box3().setFromObject(template);
  const fit = fitModel({ min: box.min.toArray(), max: box.max.toArray() }, target, entry?.rotationY ?? 0);
  if (!fit) return null;
  const group = new THREE.Group();
  group.add(template.clone()); // clone() compartilha geometria e materiais
  group.scale.setScalar(fit.scale);
  group.rotation.y = fit.rotationY;
  group.position.fromArray(fit.position);
  group.userData.role = "model";
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return group;
}

// Descarta todos os modelos-base (geometria, materiais e texturas) e esquece o cache.
export function clearModelCache() {
  const textures = new Set();
  for (const template of templates.values()) {
    template?.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        if (!m) continue;
        for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
        m.dispose();
      }
    });
  }
  textures.forEach((t) => t.dispose());
  templates.clear();
  pending.clear();
}

// O que a camada do pátio usa (os testes trocam por um carregador falso).
export const defaultModels = { entryFor, load: loadTemplate, cached: cachedTemplate, place: placeModel };
