// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";

/**
 * glTF scale parity between this client's preview and the modeling client.
 *
 * The two clients each carry their own copy of `graphic-context.ts`, so the same
 * vizRep string is rendered by two separate implementations. Any divergence between
 * them shows up as a preview that does not match the model — which is exactly how the
 * flattened spheres (Place, Variable, Start Event, ...) were lost: the modeling client
 * overwrote the scale a glTF node bakes into its own matrix. The mirror of this file
 * lives at `mmar-modeling-client-react/src/engine/graphic-context.test.ts` and pins the
 * identical expectations.
 *
 * `@/engine/global-definition` is mocked with a plain fake: importing the real one
 * constructs a WebGLRenderer at module scope, which needs a real GPU context.
 */
const fakeGlobal = vi.hoisted(() => ({
  globalObject: {
    scene: null as unknown,
    dragObjects: [] as unknown[],
    buttonObjects: [] as unknown[],
    updateLinesArray: [] as unknown[],
    current_class_instance: null as unknown,
    current_port_instance: null as unknown,
    readyForVizRepUpdate: true,
    selectedTab: 0,
    tabContext: [] as unknown[],
    render: false,
  },
}));

vi.mock("@/engine/global-definition", () => fakeGlobal);

const { graphicContext } = await import("@/engine/graphic-context");

/**
 * Minimal glTF holding one triangle under a node whose matrix flattens it on z.
 * Real vizReps author flattened primitives exactly this way — the "Sphere" node of
 * the Petri-net "Place" model carries a `matrix` with 0.1 in the z-scale slot.
 */
function makeFlattenedGltf(): string {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const bytes = new Uint8Array(positions.buffer);
  const uri = "data:application/octet-stream;base64," + btoa(String.fromCharCode(...bytes));

  return JSON.stringify({
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    // column-major; the 0.1 in slot 10 is the z scale
    nodes: [{ name: "Sphere", mesh: 0, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 1] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bytes.byteLength, target: 34962 }],
    buffers: [{ byteLength: bytes.byteLength, uri }],
  });
}

describe("graphic_gltf", () => {
  it("keeps the scale a glTF node bakes into its own matrix", async () => {
    const [mesh] = await graphicContext.graphic_gltf(makeFlattenedGltf());

    expect(mesh.scale.z).toBeCloseTo(0.1);
    expect(mesh.scale.x).toBeCloseTo(1);
  });

  it("multiplies an explicit scale onto the node's own scale", async () => {
    const [mesh] = await graphicContext.graphic_gltf(makeFlattenedGltf(), 0, 0, 0, [2, 2, 2]);

    expect(mesh.scale.toArray().map((v) => Number(v.toFixed(3)))).toEqual([2, 2, 0.2]);
  });
});

// Parity with the modeling client's graphic-context: the same vizRep must look the same
// in the preview as in the model.
describe("image textures", () => {
  const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";

  it("marks a texture as sRGB, so images are not washed out", async () => {
    const plane = await graphicContext.graphic_plane(1, 1, undefined, PIXEL);

    expect((plane.material as THREE.MeshBasicMaterial).map!.colorSpace).toBe(THREE.SRGBColorSpace);
  });
});

describe("graphic_text", () => {
  it("places a label at its offsets when no variable names come with them", async () => {
    const label = await graphicContext.graphic_text(0.4, -0.2, 0.1, 0.1, "black", "hello");

    await graphicContext.attachText(label as never, new THREE.Object3D());

    expect((label as { position: { toArray(): number[] } }).position.toArray()).toEqual([0.4, -0.2, 0.1]);
  });
});

describe("runVizRepFunction", () => {
  it("answers gc.expression.self() with the instance it is drawing, and only during the run", async () => {
    const instance = { uuid: "previewed" };
    await graphicContext.runVizRepFunction(
      `async function vizRep(gc) { await gc.setVariable('drawn', (await gc.expression.self()).uuid, false); }`,
      instance as never,
    );

    expect((graphicContext as unknown as { custom_variables: Record<string, { value: unknown }> }).custom_variables.drawn.value).toBe("previewed");
    expect(await (graphicContext as unknown as { expression: { self(): Promise<unknown> } }).expression.self()).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------------------
// The same fixes as in the modeling client's graphic-context (this file's twin): what the
// preview draws must match the model. See the modeling client's tests for the history.
// ---------------------------------------------------------------------------------------
describe("vizRep drawing fixes (parity with the modeling client)", () => {
  const RELATION = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const g = fakeGlobal.globalObject as unknown as {
    scene: THREE.Scene;
    dragObjects: THREE.Object3D[];
    buttonObjects: THREE.Object3D[];
    updateLinesArray: THREE.Object3D[];
    current_class_instance: unknown;
  };

  beforeEach(async () => {
    g.scene = new THREE.Scene();
    g.dragObjects = [];
    g.buttonObjects = [];
    g.updateLinesArray = [];
    g.current_class_instance = { uuid: RELATION };
    await graphicContext.resetInstance();
    graphicContext.custom_variables = {};
  });

  const expectPosition = (object: THREE.Object3D, expected: [number, number, number]) =>
    object.position.toArray().forEach((value, axis) => expect(value).toBeCloseTo(expected[axis]));

  const relationVizRep = (extra = "", toSize = 0.3) => `async function vizRep(gc) {
    await gc.rel_graphic_line('black', 0.003, false, 0, 0, 0);
    await gc.rel_from_object(await gc.graphic_cube(0.1, 0.1, 0.1, 'white'));
    await gc.rel_to_object(await gc.graphic_cube(${toSize}, ${toSize}, ${toSize}, 'black'));
    ${extra}
  }`;

  const drawRelation = async (code: string) => {
    await graphicContext.runVizRepFunction(code);
    return graphicContext.drawVizRep_rel();
  };
  const redrawRelation = async (code: string) => {
    await graphicContext.runVizRepFunction(code);
    await graphicContext.updateVizRepRelClass({ uuid: RELATION } as never);
  };

  it("keeps a relation's route on a redraw and leaves no second line behind", async () => {
    const line = await drawRelation(relationVizRep());
    const routed = new LineGeometry();
    routed.setPositions([0, 0, 0, 5, 0, 0]);
    line.geometry = routed;

    await redrawRelation(relationVizRep("", 0.8));

    expect(line.geometry).toBe(routed);
    expect(line.children[1].userData.boxParameter.x).toBeCloseTo(0.8);
    expect(g.scene.children.filter((c) => (c as Line2).isLine2)).toEqual([line]);
    expect(g.updateLinesArray).toEqual([line]);
  });

  it("gives a relation drawn without end markers two empty ends", async () => {
    const line = await drawRelation(`async function vizRep(gc) { await gc.rel_graphic_line('black', 0.003, false, 0, 0, 0); }`);

    expect(line.children).toHaveLength(2);
  });

  it("moves every middle label and button to the line's middle, each with its offset", async () => {
    const line = await drawRelation(
      relationVizRep(`
        await gc.rel_graphic_text_middle(await gc.graphic_text(0, 0.3, 0, 0.1, 'black', 'A'));
        await gc.rel_graphic_text_middle(await gc.graphic_text(0, -0.3, 0, 0.1, 'black', 'B'));
        await gc.graphic_button(await gc.graphic_cube(0.2, 0.2, 0.1, 'red', undefined, 0, 0.6, 0), 'code');`),
    );
    line.userData.midPoint = new THREE.Vector3(4, 2, 0);

    const [a, b] = line.userData.Label as THREE.Object3D[];
    expectPosition(a, [4, 2.3, 0]);
    expectPosition(b, [4, 1.7, 0]);
    expectPosition(line.children.find((c) => c.userData.isButton)!, [4, 2.6, 0]);
    expect(g.buttonObjects).toHaveLength(1);
  });

  it("positions a label by the variables graphic_text names", async () => {
    const label = await graphicContext.graphic_text(1, -1.2, 0.1, 0.3, "black", "TYPE", "type_x_rel", "type_y_rel", "type_z_rel");

    await graphicContext.attachText(label as never, new THREE.Object3D());

    expectPosition(label as unknown as THREE.Object3D, [1, -1.2, 0.1]);
  });

  it("keeps the labels of a scaled object at their own size after a redraw", async () => {
    const instance = { uuid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", rotation: { x: 0, y: 0, z: 0, w: 1 }, custom_variables: { scale: { x: 2, y: 2, z: 2 } }, port_instance: [] };
    g.current_class_instance = instance;
    const vizRep = `async function vizRep(gc) { await gc.graphic_cube(1, 1, 1, 'red'); await gc.graphic_text(0, 0.6, 0, 0.1, 'black', 'hi'); }`;
    await graphicContext.runVizRepFunction(vizRep);
    const object = await graphicContext.drawVizRep(new THREE.Vector3(), instance as never);

    await graphicContext.runVizRepFunction(vizRep);
    await graphicContext.updateVizRepClass(instance as never);

    expect((object.userData.Label[0] as THREE.Object3D).scale.x).toBeCloseTo(0.5);
  });

  it("merges an indexed cube with a non-indexed STL mesh", async () => {
    const stl = "solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n";
    await graphicContext.graphic_cube(1, 1, 1, "blue");
    await graphicContext.graphic_stl(new TextEncoder().encode(stl).buffer as ArrayBuffer);

    const merged = await graphicContext.getMergedObjects();

    expect(merged.geometry.getAttribute("position").count).toBe(36 + 3);
  });

  it("places a glTF mesh under its moved parent node, and keeps an unlit material unlit", async () => {
    const positions = new Float32Array([0, 0, 0, 0.2, 0, 0, 0, 0.2, 0]);
    const bytes = new Uint8Array(positions.buffer);
    const gltf = JSON.stringify({
      asset: { version: "2.0" },
      extensionsUsed: ["KHR_materials_unlit"],
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [
        { translation: [1.5, 0, 0], children: [1] },
        { mesh: 0, translation: [0, 0.8, 0] },
      ],
      materials: [{ extensions: { KHR_materials_unlit: {} } }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [0.2, 0.2, 0] }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bytes.byteLength, target: 34962 }],
      buffers: [{ byteLength: bytes.byteLength, uri: "data:application/octet-stream;base64," + btoa(String.fromCharCode(...bytes)) }],
    });

    const [mesh] = await graphicContext.graphic_gltf(gltf, 0, 0, 0, [2, 2, 2]);

    expectPosition(mesh, [3, 1.6, 0]);
    expect((mesh.material as THREE.Material).type).toBe("MeshBasicMaterial");
  });

  it("deletes every child of a deleted object, and answers undefined for an unset variable", async () => {
    const object = new THREE.Mesh();
    const children = [0, 1, 2, 3].map(() => new THREE.Mesh());
    object.add(...children);
    g.scene.add(object);
    g.dragObjects.push(object, ...children);

    await graphicContext.deleteObject(object);

    expect(g.dragObjects).toHaveLength(0);
    await expect(graphicContext.getVariableValue("never-set")).resolves.toBeUndefined();
  });
});

describe("gc.THREE and graphic_mesh (parity with the modeling client)", () => {
  beforeEach(async () => {
    (fakeGlobal.globalObject as { scene: unknown }).scene = new THREE.Scene();
    await graphicContext.resetInstance();
  });

  it("hands vizReps the three.js library the preview draws with", () => {
    expect(graphicContext.THREE).toBe(THREE);
  });

  it("draws a geometry a vizRep builds with gc.THREE, styled and placed", async () => {
    await graphicContext.runVizRepFunction(`async function vizRep(gc) {
      await gc.graphic_mesh(new gc.THREE.CircleGeometry(0.5, 4), { color: '#f6c945', opacity: 0.5 }, 1, 0, 0);
    }`);

    const [mesh] = Object.values(graphicContext.object3D) as THREE.Mesh[];
    const material = mesh.material as THREE.MeshBasicMaterial;
    expect(mesh.geometry.type).toBe("CircleGeometry");
    expect(mesh.position.x).toBe(1);
    expect(material.color.getHexString()).toBe("f6c945");
    expect(material.opacity).toBe(0.5);
  });
});

describe("ready-made shapes (parity with the modeling client)", () => {
  beforeEach(async () => {
    await graphicContext.resetInstance();
  });

  it("draws an outlined rounded rectangle and a polyline divider", async () => {
    const rect = await graphicContext.graphic_rounded_rect(3, 2, 0.1, { color: "#e3f2fd", outline: "#1565c0" });
    await graphicContext.graphic_polyline([[-1.5, 0.5], [1.5, 0.5]], 0.03, "#1565c0");

    rect.geometry.computeBoundingBox();
    expect(rect.geometry.boundingBox!.getSize(new THREE.Vector3()).x).toBeCloseTo(3);
    expect(Object.values(graphicContext.object3D)).toHaveLength(3); // fill, outline, divider
  });

  it("draws a cone and a diamond shape, and nothing for a bad size", async () => {
    const cone = await graphicContext.graphic_cone(0.1, 0.3, "black");
    await graphicContext.graphic_shape([[0, 1], [1, 0], [0, -1], [-1, 0]], "#f6c945");
    await graphicContext.graphic_circle(-1, "red");

    expect(cone.geometry.type).toBe("ConeGeometry");
    expect(Object.values(graphicContext.object3D)).toHaveLength(2);
  });
});

describe("dashes, depth and torus (parity with the modeling client)", () => {
  beforeEach(async () => {
    await graphicContext.resetInstance();
  });

  it("draws a dashed polyline, a shape with depth and a torus", async () => {
    const line = await graphicContext.graphic_polyline([[0, 0], [2, 0]], 0.1, { dash: [0.2, 0.2] });
    const slab = await graphicContext.graphic_rounded_rect(2, 1, 0.2, { depth: 0.3 });
    const torus = await graphicContext.graphic_torus(0.45, 0.04, "green");

    expect(line.geometry.getAttribute("position").count).toBe(5 * 6);
    slab.geometry.computeBoundingBox();
    expect(slab.geometry.boundingBox!.min.z).toBeCloseTo(-0.3);
    expect(torus.geometry.type).toBe("TorusGeometry");
  });
});
