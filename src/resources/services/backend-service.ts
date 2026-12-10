import { v4 as uuidv4 } from "uuid";
import { SceneType } from "@gds/models/meta/Metamodel_scenetypes.structure";
import { MetaObject, UUID } from "@gds/models/meta/Metamodel_metaobjects.structure";
import type { Attribute } from "@gds/models/meta/Metamodel_attributes.structure";
import type { AttributeType } from "@gds/models/meta/Metamodel_attributetypes.structure";
import { SceneInstance } from "@gds/models/instance/Instance_scenes.structure";
import {
  LISTED_META_TYPES,
  META_TYPES,
  MetaTypeName,
  apiPathOf,
  metaTypeDescriptor,
  resolveMetaType,
} from "@/resources/meta-model/meta-types";
import { useSelectedObjectStore } from "@/resources/store/selectedObjectStore";
import { useLogStore } from "@/resources/store/logStore";
import { logger } from "./logger";
import { useAuthStore } from "@/resources/store/authStore";
import { describeError } from "@/resources/util/describe-error";
import { apiFetch, errorMessageOf } from "./api";
import { attributeSaveProblems, attributeTypeSaveProblems } from "./metamodel-constraints";
import { authHeaders } from "./auth-token";
import { dataUrlToFile } from "./helper-service";

/**
 * Every call this client makes to `mmar-server`.
 *
 * Requests are authenticated with the stored bearer token; a call made while
 * signed out returns an empty result instead of failing, because the left
 * navigation starts loading before the sign-in dialog has been dismissed.
 * Failures are logged and swallowed rather than propagated: no caller is in a
 * position to recover from them, and the log window is where the user looks.
 */

const log = (value: string, status: string) => useLogStore.getState().log(value, status);
const store = () => useSelectedObjectStore.getState();
const auth = () => useAuthStore.getState();

/**
 * The two ways a collection response departs from "a bare JSON array of the
 * objects as stored".
 *
 * Scene types arrive wrapped in an envelope, and are the only meta type revived
 * into its data-structure class — the rest stay plain JSON, which is why code
 * that inspects them dispatches on the store's `type` tag rather than on
 * `instanceof`.
 */
const RESPONSE_QUIRKS: Partial<
  Record<MetaTypeName, { envelope?: string; revive?: (json: unknown) => MetaObject }>
> = {
  SceneType: {
    envelope: "sceneTypes",
    revive: (json) => SceneType.fromJS(json) as SceneType,
  },
};

/** 1x1 grey PNG given to a newly created file object until one is uploaded. */
const PLACEHOLDER_FILE_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAYAAACNbyblAAAAAXNSR0IArs4c6QAAAHRJREFUGFcBaQCW/wFv8t3/dgt6AEF6ngAia2wA1JssAAEJ6en/UlQcAGqvmQAg5c4AkbeuAAFX1IH/Tn9jANk1ywD72+oAURLsAAHxiZj/HBd7AKuQXgBh1dgAZL+rAAH1ExD/AvgpACqw9wBrxn0AB3TZADviLEbMrYc8AAAAAElFTkSuQmCC";

/** Default attribute type assigned to a newly created attribute. */
const DEFAULT_ATTRIBUTE_TYPE_UUID = "85897325-c2b3-4ca7-8902-8120300a08dc";

/**
 * Pattern given to a newly created attribute type, so it starts out validating
 * text rather than being unconstrained; the author narrows it from there.
 *
 * It enumerates well formed UTF-8 byte sequences. Applied to a character string
 * — which is what `new RegExp` in GeneralTabAttribute and the `~` operator in
 * the database both do — that comes out as printable ASCII plus tab, CR and LF.
 * This is the platform's existing convention: the same pattern is what
 * mmar-database gives the built-in String type and uses as the column default.
 */
const DEFAULT_ATTRIBUTE_TYPE_REGEX =
  "^([\\x09\\x0A\\x0D\\x20-\\x7E]|[\\xC2-\\xDF][\\x80-\\xBF]|\\xE0[\\xA0-\\xBF][\\x80-\\xBF]|[\\xE1-\\xEC\\xEE\\xEF][\\x80-\\xBF]{2}|\\xED[\\x80-\\x9F][\\x80-\\xBF]|\\xF0[\\x90-\\xBF][\\x80-\\xBF]{2}|[\\xF1-\\xF3][\\x80-\\xBF]{3}|\\xF4[\\x80-\\x8F][\\x80-\\xBF]{2})*$";

/** Human-readable plural used in error messages, e.g. "scene types". */
const labelOf = (name: MetaTypeName) => META_TYPES[name].label.toLowerCase();

/**
 * The collections an imported metamodel can add to: every listed one except
 * users and user groups, which are not part of a metamodel.
 */
const METAMODEL_TYPES = LISTED_META_TYPES.filter((name) => !META_TYPES[name].adminOnly);

/** What `importMetamodel` reports back to the dialog that called it. */
export type MetamodelImportResult =
  | { ok: true; sceneType: { uuid: UUID; name: string } }
  | { ok: false; error: string };

export class BackendService {
  /** Is the server reachable? Also the point at which an expired token logs out. */
  async ping(): Promise<boolean | undefined> {
    try {
      if (auth().checkTokenAndLogoutIfExpired()) {
        auth().logout();
        return;
      }
      return (await apiFetch("test")).ok;
    } catch (error) {
      logger.error(`Error testing server: ${error}`);
    }
  }

  /**
   * Fetch every object of `type` and replace that collection in the store.
   * Returns the stored collection, or `[]` when signed out or on failure.
   */
  async loadObjects(type: string): Promise<MetaObject[]> {
    const name = resolveMetaType(type);
    const path = apiPathOf(type);
    if (!name || !path) {
      console.warn(`Unknown type: ${type}`);
      return [];
    }

    try {
      const headers = authHeaders();
      if (!headers) return [];

      const response = await apiFetch(path, { method: "GET", headers });
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }

      const { envelope, revive } = RESPONSE_QUIRKS[name] ?? {};
      const payload = await response.json();
      const rows: unknown[] = envelope ? payload[envelope] : payload;
      store().setObjects(revive ? rows.map(revive) : rows, name);
      return store().getObjects(name) ?? [];
    } catch (error) {
      logger.error(`Error getting ${labelOf(name)}: ${error}`);
      return [];
    }
  }

  getSceneTypes = () => this.loadObjects("SceneType");
  getClasses = () => this.loadObjects("Class");
  getRelationClasses = () => this.loadObjects("RelationClass");
  getAttributes = () => this.loadObjects("Attribute");
  getAttributeTypes = () => this.loadObjects("AttributeType");
  getPorts = () => this.loadObjects("Port");
  getFiles = () => this.loadObjects("File");
  getProcedures = () => this.loadObjects("Procedure");
  getUsers = () => this.loadObjects("User");
  getUserGroups = () => this.loadObjects("UserGroup");

  /** Download a stored file's bytes as a browser `File`. */
  async getFileByUUID(uuid: UUID): Promise<globalThis.File | undefined> {
    try {
      const response = await apiFetch(`metamodel/files/${uuid}`);
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }
      const blob = await response.blob();
      return new globalThis.File([blob], uuid, { type: blob.type });
    } catch (error) {
      logger.error(`Error fetching endpoint: ${error}`);
    }
  }

  /**
   * Create an empty object of `type` on the server and add it to the store.
   *
   * Most types are created by POSTing a uuid and a name to their own route. The
   * exceptions all come from the server's own shape: users are created through
   * the sign-up route, files need a real (placeholder) upload body, attributes
   * need a type to point at, and relation classes need both role ends to exist.
   * Attribute types are the one exception that is not the server's doing: they
   * are given a default pattern so a new type starts out usable.
   */
  async createNewObject(type: string) {
    const descriptor = metaTypeDescriptor(type);
    if (!descriptor) {
      logger.error(`Cannot create an object of unknown type: ${type}`);
      return;
    }

    try {
      const headers = authHeaders();
      if (!headers) return;

      const generatedUuid = uuidv4();
      // The server-side default name keeps the plural REST segment it was
      // created through, e.g. "New classes".
      let content: Record<string, unknown> = {
        uuid: generatedUuid,
        name: `New ${descriptor.apiSegment}`,
      };
      let body: BodyInit;
      let url = `${apiPathOf(type)}/${generatedUuid}`;

      if (type === "File") {
        const formData = new FormData();
        formData.append(
          "file",
          await dataUrlToFile(PLACEHOLDER_FILE_DATA_URL, "placeholder.png", "image/png"),
        );
        formData.append("uuid", generatedUuid);
        formData.append("name", content.name as string);
        body = formData;
      } else {
        if (type === "Attribute") {
          content.attribute_type = { uuid: DEFAULT_ATTRIBUTE_TYPE_UUID };
          // The value every instance of it starts out holding. Empty is a value like
          // any other: the attribute type's expression decides whether it is allowed,
          // and the default type's accepts it.
          content.default_value = "";
        }
        if (type === "AttributeType") {
          content.regex_value = DEFAULT_ATTRIBUTE_TYPE_REGEX;
        }
        if (type === "RelationClass") {
          content.role_from = { uuid: uuidv4() };
          content.role_to = { uuid: uuidv4() };
        }
        if (type === "User") {
          url = "login/signup";
          content = { username: "newuser", password: "newuser" };
        }
        body = JSON.stringify(content);
      }

      const response = await apiFetch(url, { method: "POST", headers, body });
      if (!response.ok) throw new Error(`Failed to create ${type}`);

      const created = await response.json();
      created.type = type;
      store().addObject(created, type);
      return created;
    } catch (error) {
      logger.error(`Error creating new object: ${error}`);
    }
  }

  /** Persist the object currently on screen. */
  async saveSelectedObject() {
    return this.saveObject(
      store().getSelectedObject() as MetaObject,
      store().getType() as string,
    );
  }

  /**
   * What the metamodel refuses about this object, as sentences, or nothing when it may
   * be saved. Only an attribute and an attribute type carry values the metamodel can
   * refuse: an attribute is held to its attribute type, and a type only has to state a
   * regular expression that can be applied.
   */
  private metamodelProblems(objectToSave: MetaObject, type: string): string[] {
    if (type === "Attribute") {
      return attributeSaveProblems(objectToSave as unknown as Attribute);
    }
    if (type === "AttributeType") {
      return attributeTypeSaveProblems(objectToSave as unknown as AttributeType);
    }
    return [];
  }

  /**
   * Persist one object.
   *
   * Split out of `saveSelectedObject` so a background tab can be saved — the
   * unsaved-changes prompt raised when closing it — without first having to make
   * it the active selection.
   */
  async saveObject(objectToSave: MetaObject, type: string) {
    const path = apiPathOf(type);
    if (!objectToSave || !path) return;

    try {
      const headers = authHeaders();
      if (!headers) return;

      const object = objectToSave as MetaObject & {
        compress?: boolean;
        targetWidth?: number;
        quality?: number;
      };
      // `hardpatch` makes the server mirror the payload exactly, deleting the
      // children and roles the object no longer carries.
      const query = new URLSearchParams({ hardpatch: "true" });
      if (type === "File" && object.compress) {
        query.set("compress", "true");
        query.set("targetWidth", String(object.targetWidth));
        query.set("quality", String(object.quality));
      }

      const problems = this.metamodelProblems(objectToSave, type);
      if (problems.length > 0) {
        // Refused before it is sent, and the tab stays dirty: the author keeps what
        // they typed and can fix it. The server refuses the same write (see the
        // attribute rules in mmar-server), so this is the readable half of one rule.
        logger.error(`${object.name} cannot be saved: ${problems.join("; ")}.`);
        return;
      }

      const response = await apiFetch(`${path}/${object.uuid}?${query}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(object),
      });
      // The reason is the server's rule talking - a refused default value, a facet the
      // attribute type does not allow - and saying only "Failed to save" throws it away.
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }

      log(`Object ${object.name} saved`, "info");
      const saved = await response.json();
      saved.type = type;
      store().updateLocalObject(saved);
      // The tab's working copy now matches the server: drop the unsaved marker.
      store().markTabClean(object.uuid);
      return saved;
    } catch (error) {
      logger.error(`Error saving object: ${error}`);
    }
  }

  async deleteObject(uuid: UUID, type: string) {
    const path = apiPathOf(type);
    if (!path) return;

    try {
      const headers = authHeaders();
      if (!headers) return;

      const response = await apiFetch(`${path}/${uuid}`, { method: "DELETE", headers });
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }
      store().removeObject(uuid);
      return response;
    } catch (error) {
      logger.error(`Error deleting ${type}: ${error}`);
    }
  }

  /**
   * Set a user's password. Administrators only, as the server enforces.
   *
   * Separate from `saveObject` rather than part of the object it saves: a user is
   * saved by PATCHing the whole object, so a bound password field would put the
   * plaintext into the store, into the tab's undo history, and onto the wire on
   * every unrelated save — and the server ignores a password sent that way.
   *
   * Reports its outcome instead of swallowing it, unlike the calls above, because
   * the caller has to know whether to clear the field it was typed into.
   */
  async setUserPassword(uuid: UUID, password: string): Promise<boolean> {
    try {
      const headers = authHeaders();
      if (!headers) return false;

      const response = await apiFetch(`users/${uuid}/password`, {
        method: "POST",
        headers,
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }

      log("Password set", "info");
      return true;
    } catch (error) {
      logger.error(`Error setting password: ${error}`);
      return false;
    }
  }

  /**
   * Import a whole metamodel: one scene type with everything nested in it, as
   * read from a metamodel file (see `metamodel-file.ts`).
   *
   * The server creates the scene type and every nested object it does not hold
   * yet in a single transaction, so a refused import leaves nothing behind.
   *
   * Afterwards every collection the import can add to is reloaded. This is
   * deliberately not the full refresh: that resets the store, which closes every
   * open tab and throws away unsaved edits to objects the import never touched.
   *
   * Reports its outcome as well as logging it, because the dialog that calls it
   * stays open on a failure and shows the reason there.
   */
  async importMetamodel(metamodel: Record<string, unknown>): Promise<MetamodelImportResult> {
    try {
      const headers = authHeaders();
      if (!headers) return { ok: false, error: "Sign in to load a metamodel." };

      const response = await apiFetch(apiPathOf("SceneType")!, {
        method: "POST",
        headers,
        body: JSON.stringify(metamodel),
      });
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }

      // The server may have assigned the uuid, so it is read from the response.
      const created = (await response.json()) as { uuid: UUID; name: string };
      log(`Metamodel ${created.name} loaded`, "info");

      await Promise.all(METAMODEL_TYPES.map((type) => this.loadObjects(type)));
      return { ok: true, sceneType: { uuid: created.uuid, name: created.name } };
    } catch (error) {
      logger.error(`Error loading metamodel: ${describeError(error)}`);
      return { ok: false, error: describeError(error) };
    }
  }

  /**
   * Every scene instance built from `sceneTypeUUID`. Used by the 3D preview to
   * populate its mock scene.
   */
  async sceneInstancesAllGET(sceneTypeUUID: UUID): Promise<SceneInstance[]> {
    try {
      if (sceneTypeUUID === undefined || sceneTypeUUID === null) {
        throw new Error("The parameter 'sceneTypeUUID' must be defined.");
      }
      const headers = authHeaders();
      if (!headers) return [];

      const url = `instances/sceneTypes/${encodeURIComponent(sceneTypeUUID)}/sceneInstances`;
      const response = await apiFetch(url, { method: "GET", headers });
      if (!response.ok) {
        throw new Error(`${response.statusText} - ${await errorMessageOf(response)}`);
      }

      const data = await response.json();
      return Array.isArray(data)
        ? data.map((item) => SceneInstance.fromJS(item) as SceneInstance)
        : [];
    } catch (error) {
      logger.error(`Error getting scene instances: ${error}`);
      return [];
    }
  }
}

/** Application-wide instance; the service holds no per-caller state. */
export const backendService = new BackendService();
