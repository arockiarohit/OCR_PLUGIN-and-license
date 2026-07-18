let lastProcessedUrl = "";
const isIframe = window.self !== window.top;

// ----------------------------------------------------
// PARENT WINDOW LOGIC: Handles Form Population
// ----------------------------------------------------
function populateForm(data) {
  console.log("✍️ [Parent Page] Entering populateForm execution...");
  const fieldMapping = {
    // === TAB 1: PERSONAL INFORMATION ===
    fullName: "MainContent_i101",
    gender: "MainContent_i102",
    dob: "MainContent_i103",
    ssn: "MainContent_i104",
    address1: "MainContent_i105",
    address2: "MainContent_i106",
    city: "MainContent_i107",
    state: "MainContent_i108",
    postal: "MainContent_i109",
    country: "MainContent_i110",
    email: "MainContent_i111",
    contact: "MainContent_i112",

    // === TAB 2: ACCOUNT INFORMATION ===
    customerId: "MainContent_i113",
    accountType: "MainContent_i114",
    accountName: "MainContent_i115",
    accountNumber: "MainContent_i116",
    iban: "MainContent_i117",
    bic: "MainContent_i118",
    btcAddress: "MainContent_i119",
    ethAddress: "MainContent_i120",
    ltcAddress: "MainContent_i121",
    creditCardNo: "MainContent_i122",
    lastTxnAmount: "MainContent_i123",
    lastTxnDate: "MainContent_i124",

    // === TAB 3: INVESTMENT INFORMATION ===
    company: "MainContent_i125",
    bs: "MainContent_i126",
    ein: "MainContent_i127",
    skillDescription: "MainContent_i128",
    isin: "MainContent_i129",
    coupon: "MainContent_i130",
    investedAmount: "MainContent_i131",
    maturityDate: "MainContent_i132",
    bondName: "MainContent_i133",
    bondClass: "MainContent_i134",

    // === TAB 4: ASSETS INFORMATION ===
    // Last Purchase Details
    department: "MainContent_i135",
    ean13: "MainContent_i136",
    productName: "MainContent_i137",
    unitPrice: "MainContent_i138",
    user: "MainContent_i139",
    purchaseToken: "MainContent_i140",
    buyingIpv4: "MainContent_i141",
    buyingIpv6: "MainContent_i142",
    // Vehicle Details
    type: "MainContent_i143",
    model: "MainContent_i144",
    manufacturer: "MainContent_i145",
    vin: "MainContent_i146",
    // Insurance Details
    beneficiaryIdentifierId: "MainContent_i147",
    insNo: "MainContent_i148",

    // === TAB 5: LEGAL ADVISORS ===
    // Account Advisor
    accountAdvisorAdvisorId: "MainContent_i149",
    accountAdvisorName: "MainContent_i150",
    accountAdvisorContact: "MainContent_i151",
    accountAdvisorAddress: "MainContent_i152",
    // Assets Manager
    assetsManagerAdvisorId: "MainContent_i153",
    assetsManagerName: "MainContent_i154",
    assetsManagerContact: "MainContent_i155",
    assetsManagerAddress: "MainContent_i156",
    // Investment Advisor
    investmentAdvisorManagerId: "MainContent_i157",
    investmentAdvisorName: "MainContent_i158",
    investmentAdvisorContact: "MainContent_i159",
    investmentAdvisorAddress: "MainContent_i160",
    // Insurance Manager
    insuranceManagerManagerId: "MainContent_i161",
    insuranceManagerName: "MainContent_i162",
    insuranceManagerContact: "MainContent_i163",
    insuranceManagerAddress: "MainContent_i164",

    // === GENERAL ===
    recordId: ""
  };

  let filledCount = 0;
  window.pendingFills = {}; // Reset pending fills globally

  for (const [apiKey, elementId] of Object.entries(fieldMapping)) {
    if (data[apiKey] !== undefined && data[apiKey] !== null) {
      let targetElement = document.getElementById(elementId);

      // Fallback for Record ID if the sequential ID is incorrect or unknown
      if (!targetElement && apiKey === 'recordId') {
        const elements = Array.from(document.querySelectorAll('td, span, div, label, p, strong, b'));
        const recordLabel = elements.find(el => {
          const text = el.innerText || el.textContent;
          return text.trim().toLowerCase() === 'record id' || text.trim().toLowerCase() === 'record id:';
        });

        if (recordLabel) {
          let curr = recordLabel;
          while (curr && curr !== document.body) {
            const inputs = Array.from(curr.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"])'));
            if (inputs.length > 0) {
              targetElement = inputs[0]; // Record ID comes first horizontally before Capacha
              break;
            }
            curr = curr.parentElement;
          }
        }
      }

      if (targetElement) {
        fillElement(targetElement, data[apiKey]);
        filledCount++;
      } else {
        // Element not in DOM yet (e.g. inside an unmounted tab)
        window.pendingFills[elementId] = { value: data[apiKey], apiKey: apiKey };
      }
    }
  }
  console.log(`✅ [Parent Page] Form filling finished. Populated ${filledCount} fields immediately.`);

  // If there are unmounted fields (like those in Tab 4 and 5), start a DOM observer
  if (Object.keys(window.pendingFills).length > 0) {
    console.log(`⏳ [Parent Page] ${Object.keys(window.pendingFills).length} fields pending (waiting for tabs to open)...`);
    startTabObserver();
  }
}

function fillElement(targetElement, value) {
  if (targetElement.tagName === 'INPUT' || targetElement.tagName === 'TEXTAREA') {
    targetElement.value = value;
  } else {
    targetElement.innerText = value;
  }
  targetElement.dispatchEvent(new Event('input', { bubbles: true }));
  targetElement.dispatchEvent(new Event('change', { bubbles: true }));
}

function startTabObserver() {
  if (window.tabObserver) return; // Already observing
  window.tabObserver = new MutationObserver(() => {
    for (const [elementId, info] of Object.entries(window.pendingFills)) {
      const el = document.getElementById(elementId);
      if (el) {
        fillElement(el, info.value);
        delete window.pendingFills[elementId];
        console.log(`✅ [Parent Page] Late-filled element ${elementId} (${info.apiKey})`);
      }
    }
    // Stop observing once everything is filled
    if (Object.keys(window.pendingFills).length === 0) {
      console.log("🎉 [Parent Page] All pending fields filled! Stopping observer.");
      window.tabObserver.disconnect();
      window.tabObserver = null;
    }
  });
  window.tabObserver.observe(document.body, { childList: true, subtree: true });
}

if (!isIframe) {
  console.log("👀 [Parent Page] Active and waiting for data payloads...");
  window.addEventListener("message", (event) => {
    if (event.data && event.data.type === "OCR_DATA_READY") {
      console.log("📥 [Parent Page] Received live backend extraction payload!");
      populateForm(event.data.payload);
    }
  });
}

// ----------------------------------------------------
// IFRAME WINDOW LOGIC: Sends URL to Production Server
// ----------------------------------------------------
async function processImageOCR(imageUrl) {
  const productionApiEndpoint = "http://127.0.0.1:8001/extract";
  // const productionApiEndpoint = "http://216.172.152.228:8001/extract"; 
  console.log("🚀 [Iframe] Sending image URL to production backend...", imageUrl);

  try {
    // Post a clean, lightweight JSON object instead of a heavy file blob
    const response = await fetch(productionApiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url: imageUrl })
    });

    if (!response.ok) throw new Error(`Server returned HTTP Error Status: ${response.status}`);

    const realOcrData = await response.json();
    console.log("📥 [Iframe] Received API clean engine response:", realOcrData);

    window.top.postMessage({ type: "OCR_DATA_READY", payload: realOcrData }, "*");
  } catch (error) {
    console.error("❌ [Iframe] Live OCR Pipeline Network Error:", error);
  }
}

function checkPageForImage() {
  const imageBox = document.getElementById("imageBox") || document.querySelector("img[id*='imageBox']");
  if (!imageBox) return;

  if (imageBox.src && imageBox.src !== lastProcessedUrl) {
    const currentUrl = imageBox.src;
    if (currentUrl.includes("108.38") || currentUrl.includes("?q=")) {
      lastProcessedUrl = currentUrl;
      console.log("🎯 [Iframe] Target Image spotted inside frame! URL:", currentUrl);
      processImageOCR(currentUrl);
    }
  }
}

if (isIframe) {
  console.log("📸 [Iframe] Active and tracking internal image elements...");
  const globalObserver = new MutationObserver(() => {
    checkPageForImage();
  });
  globalObserver.observe(document.body, { childList: true, subtree: true });
  checkPageForImage();
}