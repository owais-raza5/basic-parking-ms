import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const TOTAL_SLOTS = 8;
let parkingSlots = [];

const slotsContainer = document.getElementById("slotsContainer");
const checkInBtn = document.getElementById("checkInBtn");
const checkoutBtn = document.getElementById("checkoutBtn");
const checkInModal = document.getElementById("checkInModal");
const checkoutModal = document.getElementById("checkoutModal");
const closeCheckIn = document.getElementById("closeCheckIn");
const closeCheckout = document.getElementById("closeCheckout");
const checkInForm = document.getElementById("checkInForm");
const checkoutForm = document.getElementById("checkoutForm");
const slotSelect = document.getElementById("slotSelect");
const checkoutSlotSelect = document.getElementById("checkoutSlotSelect");
const secretIdDisplay = document.getElementById("secretIdDisplay");
const secretIdBox = document.getElementById("secretIdBox");
const closeAfterCheckIn = document.getElementById("closeAfterCheckIn");
const checkoutMessage = document.getElementById("checkoutMessage");
const pageLoader = document.getElementById("pageLoader");

function generateSecretId() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

async function initializeSlots() {
  try {
    for (let i = 1; i <= TOTAL_SLOTS; i++) {
      const slotRef = doc(db, "parkingSlots", `slot${i}`);
      const slotDoc = await getDoc(slotRef);

      // Only create slot if it doesn't exist
      if (!slotDoc.exists()) {
        await setDoc(slotRef, {
          slotNumber: i,
          status: "empty",
          ownerName: null,
          carNumber: null,
          phone: null,
          secretId: null,
        });
      }
    }
    console.log("All parking slots initialized");
  } catch (error) {
    console.error("Error initializing slots:", error);
  }
}

async function fetchAllSlots() {
  try {
    const querySnapshot = await getDocs(collection(db, "parkingSlots"));
    const slots = [];

    querySnapshot.forEach((doc) => {
      slots.push({ id: doc.id, ...doc.data() });
    });
    slots.sort((a, b) => a.slotNumber - b.slotNumber);
    return slots;
  } catch (error) {
    console.log("Error fetching slots:", error);
    return [];
  }
}

async function checkInVehicle(slotNumber, vehicleData) {
  try {
    const slotRef = doc(db, "parkingSlots", `slot${slotNumber}`);
    const secretId = generateSecretId();

    await setDoc(slotRef, {
      slotNumber: slotNumber,
      status: "filled",
      ownerName: vehicleData.ownerName,
      carNumber: vehicleData.carNumber,
      phone: vehicleData.phone,
      secretId: secretId,
    });

    return secretId;
  } catch (error) {
    console.log("Error checking in vehicle:", error);
    throw error;
  }
}

async function checkoutVehicle(slotNumber, secretId) {
  try {
    const slotRef = doc(db, "parkingSlots", `slot${slotNumber}`);
    const slotDoc = await getDoc(slotRef);

    if (!slotDoc.exists()) {
      throw new Error("Slot not found");
    }

    const slotData = slotDoc.data();

    if (slotData.secretId !== secretId) {
      return false;
    }

    await setDoc(slotRef, {
      slotNumber: slotNumber,
      status: "empty",
      ownerName: null,
      carNumber: null,
      phone: null,
      secretId: null,
    });

    return true;
  } catch (error) {
    console.error("Error checking out vehicle:", error);
    throw error;
  }
}

function renderSlots() {
  slotsContainer.innerHTML = "";

  parkingSlots.forEach((slot) => {
    const slotDiv = document.createElement("div");
    slotDiv.className = `slot ${slot.status === "filled" ? "filled" : ""}`;

    const slotTitle = document.createElement("h2");
    slotTitle.className = "slot-title";
    slotTitle.textContent = `Slot ${slot.slotNumber}`;

    const slotArea = document.createElement("div");
    slotArea.className = "slot-area";

    if (slot.status === "filled") {
      const carImage = document.createElement("img");
      carImage.className = "slot-image";
      carImage.src = "imgs/car.png";
      carImage.alt = "car";
      slotArea.appendChild(carImage);
    } else {
      const emptyText = document.createElement("h2");
      emptyText.className = "slot-empty";
      emptyText.textContent = "EMPTY";
      slotArea.appendChild(emptyText);
    }

    slotDiv.appendChild(slotTitle);
    slotDiv.appendChild(slotArea);
    slotsContainer.appendChild(slotDiv);
  });
}

function updateSlotDropdowns() {
  slotSelect.innerHTML = '<option value="">-- Choose an empty slot --</option>';
  parkingSlots
    .filter((slot) => slot.status === "empty")
    .forEach((slot) => {
      const option = document.createElement("option");
      option.value = slot.slotNumber;
      option.textContent = `Slot ${slot.slotNumber}`;
      slotSelect.appendChild(option);
    });

  checkoutSlotSelect.innerHTML =
    '<option value="">-- Choose a filled slot --</option>';
  parkingSlots
    .filter((slot) => slot.status === "filled")
    .forEach((slot) => {
      const option = document.createElement("option");
      option.value = slot.slotNumber;
      option.textContent = `Slot ${slot.slotNumber} (${slot.carNumber})`;
      checkoutSlotSelect.appendChild(option);
    });
}

async function refreshUI() {
  parkingSlots = await fetchAllSlots();
  renderSlots();
  updateSlotDropdowns();
}

function openModal(modal) {
  modal.style.display = "block";
}

function closeModal(modal) {
  modal.style.display = "none";
  checkInForm.reset();
  checkoutForm.reset();
  secretIdDisplay.style.display = "none";
  checkoutMessage.style.display = "none";
}

checkInBtn.addEventListener("click", () => {
  openModal(checkInModal);
  updateSlotDropdowns();
});

checkoutBtn.addEventListener("click", () => {
  openModal(checkoutModal);
  updateSlotDropdowns();
});

closeCheckIn.addEventListener("click", () => closeModal(checkInModal));
closeCheckout.addEventListener("click", () => closeModal(checkoutModal));

window.addEventListener("click", (event) => {
  if (event.target === checkInModal) {
    closeModal(checkInModal);
  }
  if (event.target === checkoutModal) {
    closeModal(checkoutModal);
  }
});

closeAfterCheckIn.addEventListener("click", () => {
  closeModal(checkInModal);
  refreshUI();
});

checkInForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const slotNumber = Number.parseInt(slotSelect.value);
  const ownerName = document.getElementById("ownerName").value.trim();
  const carNumber = document.getElementById("carNumber").value.trim();
  const phoneNumber = document.getElementById("phoneNumber").value.trim();

  if (!slotNumber || !ownerName || !carNumber || !phoneNumber) {
    alert("Please fill in all fields");
    return;
  }

  try {
    const secretId = await checkInVehicle(slotNumber, {
      ownerName,
      carNumber,
      phone: phoneNumber,
    });
    checkInForm.style.display = "none";
    secretIdDisplay.style.display = "block";
    secretIdBox.textContent = secretId;
  } catch (error) {
    alert("Error during check-in. Please try again.");
    console.error(error);
  }
});

checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const slotNumber = Number.parseInt(checkoutSlotSelect.value);
  const secretId = document.getElementById("secretId").value.trim();

  if (!slotNumber || !secretId) {
    alert("Please fill in all fields");
    return;
  }

  if (secretId.length !== 4 || isNaN(secretId)) {
    alert("Secret ID must be a 4-digit number");
    return;
  }

  try {
    const success = await checkoutVehicle(slotNumber, secretId);

    checkoutMessage.style.display = "block";

    if (success) {
      checkoutMessage.className = "message-display success";
      checkoutMessage.textContent = "Checkout Successful! Slot is now empty.";

      // Refresh UI after 2 seconds
      setTimeout(() => {
        closeModal(checkoutModal);
        refreshUI();
      }, 2000);
    } else {
      checkoutMessage.className = "message-display error";
      checkoutMessage.textContent =
        "Invalid Secret ID! Please check and try again.";
    }
  } catch (error) {
    checkoutMessage.style.display = "block";
    checkoutMessage.className = "message-display error";
    checkoutMessage.textContent = "Error during checkout. Please try again.";
    console.log(error);
  }
});

async function initApp() {
  try {
    pageLoader.style.display = "flex";
    await initializeSlots();
    await refreshUI();
    pageLoader.style.display = "none";

    console.log("Init successfull!");
  } catch (error) {
    pageLoader.style.display = "none";
    console.log("Init failed:", error);
  }
}

document.addEventListener("DOMContentLoaded", initApp);
