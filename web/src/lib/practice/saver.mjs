// Saves practice changes a moment after typing stops. Changes to one item are
// merged; one that fails is kept and goes out with the next save. No Node
// imports: this runs in the browser, and in a test with a stand-in for `send`.

/**
 * @param {{ send: (id: string, fields: object) => Promise<void>, onState: (state: "saving" | "saved" | "failed", error: string) => void, delay?: number }} options
 */
export function createSaver({ send, onState, delay = 600 }) {
  /** @type {Record<string, object>} */
  let pending = {};
  /** @type {Promise<void> | null} */
  let running = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  async function run() {
    let error = "";
    onState("saving", "");
    while (Object.keys(pending).length && !error) {
      const batch = pending;
      pending = {};
      for (const [id, fields] of Object.entries(batch)) {
        try {
          await send(id, fields);
        } catch (e) {
          error = e instanceof Error ? e.message : String(e);
          pending[id] = { ...fields, ...pending[id] }; // what was typed since wins
        }
      }
    }
    onState(error ? "failed" : "saved", error);
  }

  function flush() {
    clearTimeout(timer);
    if (running) return running;
    if (!Object.keys(pending).length) return Promise.resolve();
    running = run().finally(() => { running = null; });
    return running;
  }

  return {
    change(/** @type {string} */ id, /** @type {object} */ fields) {
      pending[id] = { ...pending[id], ...fields };
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
  };
}
