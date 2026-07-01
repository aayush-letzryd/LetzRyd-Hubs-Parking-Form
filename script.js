/* ═══════════════════════════════════════════════════════════
   LetzRyd Partner Hubs Portal — script.js
   Full Production Framework: SurveyJS + Metrics Dashboard + Records Table
   Uncompromised Standard for LetzRyd Operations
═══════════════════════════════════════════════════════════ */

// ─────────────────────────────────────────────────────────
// SurveyJS Form Definition
// ─────────────────────────────────────────────────────────
const surveyJson = {
    showQuestionNumbers: "off",
    widthMode: "responsive",

    completedHtml: `
        <div style="text-align:center;padding:48px 24px;">
            <svg style="width:64px;height:64px;color:#1ab394;margin:0 auto 20px;display:block;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" stroke-linecap="round" stroke-linejoin="round"/>
                <polyline points="22 4 12 14.01 9 11.01" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <h2 style="font-size:22px;font-weight:700;color:#0a1650;margin-bottom:8px;font-family:'Poppins',sans-serif;">Hub Registered Successfully</h2>
            <p style="color:#64748b;font-size:14px;margin-bottom:28px;font-family:'DM Sans',sans-serif;">The hub location details have been securely saved to the database.</p>
            <button onclick="startNewHub()" style="background:#1ab394;color:#fff;border:none;border-radius:8px;padding:10px 28px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;">
                + Register Another Hub
            </button>
        </div>
    `,

    elements: [
        {
            type: "panel",
            name: "hub_details_panel",
            title: "1. HUB DETAILS",
            width: "32%",
            elements: [
                { type: "text", name: "hub_name", title: "🏢 HUB NAME", placeholder: "e.g., Koramangala Hub", isRequired: true },
                { type: "dropdown", name: "city_name", title: "🏙️ CITY", placeholder: "Select city...", isRequired: true, choicesByUrl: { url: "/api/cities", valueName: "value", titleName: "text" } },
                { type: "text", name: "address", title: "📍 ADDRESS", placeholder: "Full street address...", isRequired: true },
                { type: "text", name: "pincode", title: "🔢 PIN CODE", inputType: "number", isRequired: true }
            ]
        },
        {
            type: "panel",
            name: "capacity_facilities_panel",
            title: "2. CAPACITY & FACILITIES",
            width: "32%",
            startWithNewLine: false,
            elements: [
                { type: "dropdown", name: "facility_type", title: "🏗️ FACILITY TYPE", choices: ["Open Parking", "Covered Parking", "Maintenance Hub", "Charging Station"], isRequired: true },
                { type: "text", name: "total_capacity", title: "📊 TOTAL CAPACITY", inputType: "number", isRequired: true },
                { type: "radiogroup", name: "ev_charging", title: "⚡ EV CHARGING", choices: ["Yes", "No"], colCount: 2 },
                { type: "radiogroup", name: "security_cctv", title: "🛡️ SECURITY / CCTV", choices: ["Yes", "No"], colCount: 2 }
            ]
        },
        {
            type: "panel",
            name: "operations_contact_panel",
            title: "3. OPERATIONS CONTACT",
            width: "32%",
            startWithNewLine: false,
            elements: [
                { type: "text", name: "hub_manager", title: "👤 MANAGER NAME", placeholder: "Full name..." },
                { type: "text", name: "manager_phone", title: "📞 MANAGER PHONE", inputType: "tel" },
                { type: "text", name: "operating_hours", title: "⏰ HOURS", placeholder: "e.g., 24/7" },
                { type: "file", name: "hub_photo", title: "📸 HUB PHOTO", allowCameraAccess: true, capture: "camera", storeDataAsText: true }
            ]
        }
    ]
};

// ─────────────────────────────────────────────────────────
// Global SurveyJS State
// ─────────────────────────────────────────────────────────
const survey = new Survey.Model(surveyJson);
let hubId = null; 

// ─────────────────────────────────────────────────────────
// UI Initialization
// ─────────────────────────────────────────────────────────
$(function () { 
    $("#surveyElement").Survey({ model: survey }); 
});

// ─────────────────────────────────────────────────────────
// Tab Framework (Maintained for Layout Consistency)
// ─────────────────────────────────────────────────────────
window.showTab = function(tab) {
    var formTab = document.getElementById("tab-form");
    if (formTab) formTab.style.display = (tab === 'form') ? 'block' : 'none';
};

// ─────────────────────────────────────────────────────────
// Live Clock Handler (Maintain LetzRyd Standard)
// ─────────────────────────────────────────────────────────
function updateClock() {
    var el = document.getElementById("liveClock");
    if (el) {
        el.textContent = new Date().toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour12: true
        });
    }
}
setInterval(updateClock, 1000);
updateClock();

// ─────────────────────────────────────────────────────────
// Form Management & Record Retrieval
// ─────────────────────────────────────────────────────────
window.startNewHub = function() {
    hubId = null;
    survey.clear(true, true);
    updateFormBanner(false, null);
    scrollToForm();
};

function scrollToForm() {
    var el = document.getElementById("surveyElement");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function updateFormBanner(editing, id) {
    var el = document.querySelector(".lr-fch-desc");
    if (el) {
        el.textContent = editing ? ("Editing Hub record #" + id) : "Register new hubs, update parking capacities, and manage facility security details.";
    }
}

window.retrieveHubRecord = function() {
    var idInput = document.getElementById("hubIdInput");
    if (!idInput || !idInput.value.trim()) {
        alert("Please enter a valid hub record ID.");
        return;
    }
    var recordId = parseInt(idInput.value.trim(), 10);
    if (isNaN(recordId)) {
        alert("Record ID must be a number.");
        return;
    }
    loadHubIntoForm(recordId);
};

// ─────────────────────────────────────────────────────────
// Backend Communication API Framework
// ─────────────────────────────────────────────────────────
function loadHubIntoForm(id) {
    fetch("/api/hub/" + id)
        .then(function (r) {
            if (!r.ok) throw new Error("Not found");
            return r.json();
        })
        .then(function (data) {
            hubId = id;
            survey.data = data;
            updateFormBanner(true, id);
            showTab("form");
            scrollToForm();
        })
        .catch(function () {
            alert("Hub Record #" + id + " not found in database.");
            hubId = null;
            updateFormBanner(false, null);
        });
}

function extractImage(val) {
    if (!val) return null;
    if (Array.isArray(val) && val.length > 0) {
        var first = val[0];
        return (typeof first === "object" && first.content) ? first.content : String(first);
    }
    return (typeof val === "string" && val.startsWith("data:")) ? val : null;
}

// ─────────────────────────────────────────────────────────
// Submit Handler (API POST/PUT)
// ─────────────────────────────────────────────────────────
survey.onComplete.add(function (sender) {
    var d = sender.data;
    var payload = { 
        ...d, 
        hub_photo: extractImage(d.hub_photo) 
    };

    var url = hubId ? ("/api/hub/" + hubId) : "/api/hub";
    var method = hubId ? "PUT" : "POST";

    fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    })
    .then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error(t); });
        return r.json();
    })
    .then(function (result) {
        if (result.success) {
            hubId = null;
            updateFormBanner(false, null);
        } else {
            throw new Error("Server returned success=false");
        }
    })
    .catch(function (err) {
        alert("Failed to save hub record: " + err.message);
        survey.clear(true, true);
    });
});

// ─────────────────────────────────────────────────────────
// End of Production-Standard Script
// ─────────────────────────────────────────────────────────