// IntelliSense documentation for the Monaco editor — the `gc` GraphicContext API
// and its `expression` ExpressionUtility surface. Copied VERBATIM from the old
// `views/code-editor/code-editor.ts` addExtraLib() block. If the documentation
// changes, update it here. Registered once via monaco.languages.typescript.
// javascriptDefaults.addExtraLib (see CodeEditor.tsx).
export const GC_INTELLISENSE = `
/**
 * Expression utility functions for attribute and relation handling.
 */
declare type ExpressionUtility = {
  /** Calls the value of the attribute instance in the local client based on the UUID of the meta attribute. */
  attrval(attrUUID: string): Promise<string>;
  /** Calls the value of the attribute instance in the local client based on the name of the meta attribute. */
  attrvalByName(attrName: string): Promise<string>;
  /** Calls the value of the attribute instance in the local client based on the UUID of the meta attribute and the UUID of any type of instance. */
  attrvalByInst(attrUUID: string, instUUID: string): Promise<string>;
  /** Retrieves the attribute instance in the local client based on the UUID of any type of instance and the meta attribute UUID. */
  getAttrByInstanceUUID(instanceUUID: string, metaAttributeUUID: string): Promise<AttributeInstance>;
  /** Writes an attribute value of a class, relation, port or scene instance, by the UUID of its meta attribute, as an edit in the attribute window does: stored as text, shown in the attribute window, sent to collaborators and saved. Answers whether the value changed; writing the stored value again changes and sends nothing, so a mechanism may write on every run. No redraw and no undo step of its own: call checkForVisualizationUpdateByAttributeUUID when a vizRep shows the value. Changes only your client for an instance of another scene, or while you may only read the shared scene. A port's value is saved but reaches collaborators only when they load the scene again. Sharing and saving happen in the modeling client only. */
  setAttrvalByInstanceUUID(instanceUUID: string, metaAttributeUUID: string, value: any): Promise<boolean>;
  /** Retrieves all class (and relation class) instances in the local client based on the UUID of the meta class. */
  getClassInstancesByMetaUUID(metaClassUUID: string): Promise<ClassInstance[]>;
  /** Retrieves the source (origin) class instance in the local client based on the UUID of the relation class instance. */
  getSourceByRelInstanceUUID(relInstanceUUID: string): Promise<ClassInstance>;
  /** Retrieves the destination (target) class instance in the local client based on the UUID of the relation class instance. */
  getDestinationByRelInstanceUUID(relInstanceUUID: string): Promise<ClassInstance>;
  /** Retrieves all relation class instances in the local client where the given instance is the destination (target) based on its UUID and optionally filters them by a specific relation type (metaClassUUID). */
  getIncomingRelationsByInstanceUUID(instanceUUID: string, metaClassUUID?: string | null): Promise<RelationclassInstance[]>;
  /** Retrieves all relation class instances in the local client where the given instance is the source (origin) based on its UUID and optionally filters them by a specific relation type (metaClassUUID). */
  getOutgoingRelationsByInstanceUUID(instanceUUID: string, metaClassUUID?: string | null): Promise<RelationclassInstance[]>;
  /** Checks if any type of instance in the local client has both incoming and outgoing relations (i.e. is connected). */
  isConnected(instanceUUID: string): Promise<boolean>;
  /** The instance whose vizRep is running (class, relation or port instance). Undefined outside a vizRep. */
  self(): Promise<any>;
  /** The value of an attribute of any instance, by the name of its meta attribute. */
  attrvalByNameAndInst(attrName: string, instUUID: string): Promise<string>;
  /** The instances at the far ends of the relations ENDING at the given instance (its sources), each once, in relation order. Ports and relations count too. Optionally only relations of the given relation class(es). */
  getSourcesByInstanceUUID(instanceUUID: string, relationClassUUIDs?: string | string[] | null): Promise<any[]>;
  /** The instances at the far ends of the relations STARTING at the given instance (its destinations), each once, in relation order. Ports and relations count too. Optionally only relations of the given relation class(es). */
  getDestinationsByInstanceUUID(instanceUUID: string, relationClassUUIDs?: string | string[] | null): Promise<any[]>;
  /** The rows of a table attribute of any instance, top to bottom. Each row maps its cells by column name and by column meta attribute UUID: row.Product.value. Empty when there is no such attribute. */
  getTableRows(instanceUUID: string, tableAttrUUID: string): Promise<Record<string, AttributeInstance>[]>;
  /** The instance a reference attribute — or a cell of a reference column — points at. Undefined when there is none or it is not in the local client. */
  getReference(attributeInstance: AttributeInstance): Promise<any>;
  /** Checks if there is a visual update. */
  checkForVisualizationUpdate(): void;
  /** Checks if there is a visual update regarding a specific AttributeInstance. */
  checkForVisualizationUpdateByAttributeUUID(instanceUUID: string, metaAttributeUUID: string): void;
  /** Retrieves an uploaded file as a data URL, e.g. for a texture ("map") or an "icon". */
  getImageByUUID(fileUUID: string): Promise<string>;
  /** Retrieves an uploaded file as raw bytes, for graphic_gltf or graphic_stl. */
  getGltfByUUID(fileUUID: string): Promise<ArrayBuffer>;
  /** Writes a line to the log window, and nothing else (notify is the snackbar). Status is the icon shown beside the line: "info" (the default), "done", "close", "error", "warning", or another Material icon name. Modeling client only. */
  log(message: string, status?: string): void;
  /** Shows the snackbar for a few seconds, and nothing else (log is the log window). Severity is "error", "warning", "info" (the default) or "success"; anything else shows as "info". The message is shown as text. There is one snackbar, shared with the app's own messages, so a new message replaces the one showing: from a mechanism, notify when something changes rather than on every run. Modeling client only. */
  notify(message: string, severity?: "error" | "warning" | "info" | "success"): void;
  /** Fetches every scene into the local client, so the other calls can reach referenced instances in other scenes. Modeling client only, for procedures. */
  loadAllSceneInstances(): Promise<void>;
  /** Retrieves any instance in the local client based on its UUID. Modeling client only, for procedures. */
  getInstanceByUUID(instanceUUID: string): Promise<any>;
  /** Moves a class or port instance of the open scene to a position, in the same coordinates as its coordinates_2d (a port's are relative to its class). Saved, synced and its relation lines re-routed as after a drag; not an undo step of its own. Numbers or numeric strings. Does NOT check whether someone is dragging it: call getTransformState first, or the object flickers under their pointer. Modeling client only, for mechanisms and procedures. */
  setPositionByInstanceUUID(instanceUUID: string, x: number, y: number, z: number): Promise<void>;
  /** Turns a class or port instance of the open scene to a rotation, given as a quaternion like its rotation field (x, y, z, w); normalised. Otherwise as setPositionByInstanceUUID. Modeling client only, for mechanisms and procedures. */
  setRotationByInstanceUUID(instanceUUID: string, x: number, y: number, z: number, w: number): Promise<void>;
  /** Turns a class or port instance of the open scene by angles in degrees about the x, y and z axes, applied in that order (three.js's "XYZ"); for turning in the drawing plane only z is needed, e.g. (uuid, 0, 0, 90). Otherwise as setRotationByInstanceUUID. Modeling client only, for mechanisms and procedures. */
  setRotationInDegreesByInstanceUUID(instanceUUID: string, x: number, y: number, z: number): Promise<void>;
  /** Resizes a class or port instance of the open scene, like its custom_variables.scale; its labels and buttons keep their size. A factor of 0 is refused. Otherwise as setPositionByInstanceUUID. Modeling client only, for mechanisms and procedures. */
  setScaleByInstanceUUID(instanceUUID: string, x: number, y: number, z: number): Promise<void>;
  /** Whether anyone — you, or a collaborator in a shared scene — is moving, turning or resizing an instance right now. A snapshot of this moment: a mechanism sees only a transform still going on when it runs. Modeling client only. */
  getTransformState(instanceUUID: string): Promise<{ moving: boolean; rotating: boolean; scaling: boolean }>;
  /** Deletes a class or relation instance of the open scene as the Delete key does: a class takes its relations and ports, a relation its bendpoints. Saved, synced and recorded as one undo step. Answers false and deletes nothing when the open scene holds no such class or relation instance (a port goes only with its class), or when the user may only read the shared scene. Checks nothing else: when to delete is your decision, e.g. with getTransformState. Modeling client only, for mechanisms, procedures and simulations; never from a vizRep. */
  deleteInstanceByUUID(instanceUUID: string): Promise<boolean>;
};

/**
 * How graphic_mesh and the ready-made shapes are drawn: a colour ('red', '#ff0000'), or these settings.
 */
declare type GraphicStyle = string | {
  /** A colour, e.g. 'red' or '#ff0000'. */
  color?: string;
  /** A texture, as a data URL. */
  map?: string;
  /** 0..1; below 1 is see-through. */
  opacity?: number;
  /** Shaded by the scene's lights. Flat by default, like every other primitive. */
  lit?: boolean;
  /** Visible from behind too. True by default. */
  doubleSided?: boolean;
  /** A border along the edge of a circle, rounded rectangle or shape: a colour, or { color, width, dash } (black and 0.03 wide unless given; dash as below). */
  outline?: string | { color?: string; width?: number; dash?: number[] };
  /** Thickness for a circle, rounded rectangle or shape: a solid slab whose front stays in place and whose thickness goes backwards, so it shows in a tilted 3D or AR view. Use lit: true to see its sides shaded. */
  depth?: number;
  /** For graphic_polyline: [dash length, gap length], e.g. [0.1, 0.05]. */
  dash?: number[];
};

/**
 * GraphicContext class for 3D graphics operations.
 */
declare type GraphicContext = {
  /** Set a variable in the context. */
  setVariable(name: string, value: any, instance_adaptable: boolean): Promise<void>;
  /** Get a variable value from the context. */
  getVariableValue(name: string): Promise<any>;
  /** Get a variable's instance adaptability status. */
  getVariableInstance_adaptable(name: string): Promise<any>;
  /** Create a 3D cube object. */
  graphic_cube(width: number, height: number, depth: number, color?: string, map?: string, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** Create a 3D plane object. */
  graphic_plane(width: number, height: number, color?: string, map?: string, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** Create a 3D sphere object. */
  graphic_sphere(radius: number, widthSegments: number, heightSegments: number, color?: string, map?: string, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** Create a 3D cylinder object. */
  graphic_cylinder(radiusTop: number, radiusBottom: number, height: number, radialSegments: number, heightSegments: number, color?: string, map?: string, x_rel?: number, y_rel?: number, z_rel?: number, openEnded?: boolean, thetaStart?: number, thetaLength?: number): Promise<any>;
  /** Load a predefined GLTF object. The optional scale multiplies the scale baked into the model's own nodes. */
  graphic_gltf(objectString: string | ArrayBuffer, x_rel?: number, y_rel?: number, z_rel?: number, scale?: number[]): Promise<any>;
  /** Load an STL mesh. */
  graphic_stl(buffer: ArrayBuffer, scale?: number[], x_rel?: number, y_rel?: number, z_rel?: number, color?: string): Promise<any>;
  /** three.js itself, to build any geometry for graphic_mesh: new gc.THREE.RingGeometry(0.4, 0.45, 64), new gc.THREE.ConeGeometry(0.1, 0.3, 24), a new gc.THREE.Shape() outline with new gc.THREE.ShapeGeometry(shape), … */
  THREE: any;
  /** Draw any three.js geometry, or a complete mesh with its own material, as part of the vizRep. Returns the mesh, which can be rotated, made a button or a relation end. */
  graphic_mesh(shape: any, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A disc, in the xy plane. Takes an outline in its style. */
  graphic_circle(radius: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A flat ring between two radii: an outlined circle without its fill. */
  graphic_ring(innerRadius: number, outerRadius: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A cone, its tip pointing up (+y). As rel_to_object it is an arrowhead pointing at the target. */
  graphic_cone(radius: number, height: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A rectangle centred on its position, corners rounded by radius (0 for square corners). Takes an outline in its style. */
  graphic_rounded_rect(width: number, height: number, radius: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A filled shape with straight sides through [x, y] points, e.g. a diamond [[0, 1], [1, 0], [0, -1], [-1, 0]]. Takes an outline in its style. */
  graphic_shape(points: number[][], style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A line width wide through [x, y] points, e.g. a compartment divider. Repeat the first point at the end to close it. */
  graphic_polyline(points: number[][], width: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** A ring that is round all the way around (a donut) lying in the xy plane: looks like a ring from the front and keeps its rim when the view is tilted. radius is the ring's, tube the thickness of its rim. Use lit: true to see it shaded. */
  graphic_torus(radius: number, tube: number, style?: GraphicStyle, x_rel?: number, y_rel?: number, z_rel?: number): Promise<any>;
  /** Create a 3D button object. */
  graphic_button(object: any, expression?: string): Promise<any>;
  /** Create a 3D text object. */
  graphic_text(x_rel: number, y_rel: number, z_rel: number, size: number, color: string, att: string, pos_name_x?: string, pos_name_y?: string, pos_name_z?: string, rx?: number, ry?: number, rz?: number, rw?: number): Promise<any>;
  /** Create a 3D line for relations. */
  rel_graphic_line(color: string, line_width: number, dashed: boolean, dash_scale: number, dash_size: number, gap_size: number): Promise<void>;
  /** Define the from-object for a relation. */
  rel_from_object(object: any): Promise<void>;
  /** Define the to-object for a relation. */
  rel_to_object(object: any): Promise<void>;
  /** Add text to the from-object of a relation. */
  rel_graphic_text_from(textObject: any): Promise<void>;
  /** Add text to the middle of a relation. */
  rel_graphic_text_middle(textObject: any): Promise<void>;
  /** Add text to the to-object of a relation. */
  rel_graphic_text_to(textObject: any): Promise<void>;
  /** Expression utility functions. */
  expression: ExpressionUtility;
};

declare const gc: GraphicContext;
`;
