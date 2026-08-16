import { app } from "../../scripts/app.js";

const NODE_CLASS = "RDCHTS_ResolutionSwitcher";

async function fetchPresets() {
    const res = await fetch("/resolution_presets/list");
    return await res.json();
}

async function addPreset(name, width, height) {
    const res = await fetch("/resolution_presets/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, width, height }),
    });
    return await res.json();
}

async function deletePreset(name) {
    const res = await fetch("/resolution_presets/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
    });
    return await res.json();
}

function updateSizeDisplay(node, presetName) {
    const dims = node.presetsData && node.presetsData[presetName];
    const text = dims ? `${dims[0]}x${dims[1]}` : "—";
    if (typeof node.setSizeDisplay === "function") {
        node.setSizeDisplay(text);
    }
}

function resizeNode(node) {
    const size = node.computeSize();
    node.setSize([node.size[0], size[1]]);
    node.setDirtyCanvas(true, true);
}

async function refreshPresets(node, selectName) {
    const data = await fetchPresets();
    node.presetsData = data;
    const names = Object.keys(data);
    const presetWidget = node.widgets.find((w) => w.name === "preset");
    if (!presetWidget) return;

    presetWidget.options.values = names.length ? names : ["(no presets — add one below)"];

    if (selectName && names.includes(selectName)) {
        presetWidget.value = selectName;
    } else if (!names.includes(presetWidget.value)) {
        presetWidget.value = presetWidget.options.values[0];
    }

    updateSizeDisplay(node, presetWidget.value);
    node.setDirtyCanvas(true, true);
}

app.registerExtension({
    name: "raduchits.resolution_presets",
    async nodeCreated(node) {
        if (node.comfyClass !== NODE_CLASS) return;

        // Replace the plain STRING widget with a real combo widget rather than
        // mutating its .type in place — the Vue-based frontend doesn't reliably
        // re-render a retyped widget.
        const oldIndex = node.widgets.findIndex((w) => w.name === "preset");
        if (oldIndex !== -1) node.widgets.splice(oldIndex, 1);

        node.addWidget("combo", "preset", "(loading...)", (value) => updateSizeDisplay(node, value), {
            values: ["(loading...)"],
        });

        // Plain info line, not meant to be interactive. A DOM widget with our
        // own <div> avoids the click/focus highlight that a real text input
        // widget gets — there's nothing to click, so nothing lights up.
        const labelColor = "var(--descrip-text, #9e9e9e)";
        if (typeof node.addDOMWidget === "function") {
            const row = document.createElement("div");
            row.style.cssText =
                "display:flex;justify-content:space-between;align-items:center;" +
                "width:100%;height:100%;box-sizing:border-box;padding:0 4px;font-size:12px;" +
                "user-select:none;pointer-events:none;";
            const label = document.createElement("span");
            label.textContent = "size";
            label.style.color = labelColor;
            const value = document.createElement("span");
            value.textContent = "—";
            value.style.color = labelColor;
            row.appendChild(label);
            row.appendChild(value);
            const domWidget = node.addDOMWidget("size", "display", row, { serialize: false });
            // addDOMWidget defaults to a much taller reserved area (built for
            // things like text areas). Force it down to a normal widget row
            // height so it doesn't leave a big gap above/below.
            if (domWidget) {
                domWidget.computeSize = () => [0, 20];
            }
            node.setSizeDisplay = (text) => {
                value.textContent = text;
            };
        } else {
            // Fallback for older ComfyUI frontends without addDOMWidget.
            const sizeWidget = node.addWidget("text", "size", "—", () => {}, { readonly: true });
            node.setSizeDisplay = (text) => {
                sizeWidget.value = text;
            };
        }

        const toggleButton = node.addWidget("button", "Add new preset", null, () => {
            toggleFields();
        });

        const nameWidget = node.addWidget("text", "Preset name", "", () => {}, {});
        const widthWidget = node.addWidget("number", "Width", 1024, () => {}, {
            min: 1,
            max: 16384,
            step: 8,
            precision: 0,
        });
        const heightWidget = node.addWidget("number", "Height", 1024, () => {}, {
            min: 1,
            max: 16384,
            step: 8,
            precision: 0,
        });

        const addButton = node.addWidget("button", "Save", null, async () => {
            const name = (nameWidget.value || "").trim();
            const width = Math.round(widthWidget.value);
            const height = Math.round(heightWidget.value);

            if (!name) {
                addButton.name = "Type a name above first";
                node.setDirtyCanvas(true, true);
                setTimeout(() => {
                    addButton.name = "Save";
                    node.setDirtyCanvas(true, true);
                }, 1500);
                return;
            }
            if (!width || !height || width <= 0 || height <= 0) {
                addButton.name = "Invalid width/height";
                node.setDirtyCanvas(true, true);
                setTimeout(() => {
                    addButton.name = "Save";
                    node.setDirtyCanvas(true, true);
                }, 1500);
                return;
            }

            await addPreset(name, width, height);
            await refreshPresets(node, name);
            nameWidget.value = "";
            hideFields();
        });

        const hiddenWidgets = [nameWidget, widthWidget, heightWidget, addButton];
        let fieldsOpen = false;

        function hideFields() {
            for (const w of hiddenWidgets) {
                const i = node.widgets.indexOf(w);
                if (i !== -1) node.widgets.splice(i, 1);
            }
            fieldsOpen = false;
            toggleButton.name = "Add new preset";
            resizeNode(node);
        }

        function showFields() {
            const insertAt = node.widgets.indexOf(toggleButton) + 1;
            node.widgets.splice(insertAt, 0, ...hiddenWidgets);
            fieldsOpen = true;
            toggleButton.name = "Cancel";
            resizeNode(node);
        }

        function toggleFields() {
            if (fieldsOpen) hideFields();
            else showFields();
        }

        // start collapsed
        hideFields();
        resizeNode(node);

        let deleteArmed = false;
        let deleteResetTimer = null;
        const deleteButton = node.addWidget("button", "Delete selected preset", null, async () => {
            const presetWidget = node.widgets.find((w) => w.name === "preset");
            const current = presetWidget.value;
            if (!current || current.startsWith("(no presets")) return;

            if (!deleteArmed) {
                deleteArmed = true;
                deleteButton.name = `Click again to confirm delete "${current}"`;
                node.setDirtyCanvas(true, true);
                clearTimeout(deleteResetTimer);
                deleteResetTimer = setTimeout(() => {
                    deleteArmed = false;
                    deleteButton.name = "Delete selected preset";
                    node.setDirtyCanvas(true, true);
                }, 3000);
                return;
            }

            clearTimeout(deleteResetTimer);
            deleteArmed = false;
            deleteButton.name = "Delete selected preset";
            await deletePreset(current);
            await refreshPresets(node);
            node.setDirtyCanvas(true, true);
        });

        await refreshPresets(node);
    },
});
