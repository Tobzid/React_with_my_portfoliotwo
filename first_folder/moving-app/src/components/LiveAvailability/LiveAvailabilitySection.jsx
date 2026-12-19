import { useEffect, useState } from "react";
import "./LiveAvailabilitySection.css";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

const TIME_SLOTS = [
  { id: "morning", label: "Morning Window", hours: "8:00 AM – 12:00 PM" },
  { id: "afternoon", label: "Afternoon Window", hours: "12:30 PM – 4:30 PM" },
  { id: "evening", label: "Evening Window", hours: "5:00 PM – 8:00 PM" },
];

function getLocalTomorrowISO() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function LiveAvailabilitySection({ onSelectSlot }) {
  const [selectedDate, setSelectedDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Quick-booking form state after clicking a slot
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingError, setBookingError] = useState("");

  useEffect(() => {
    setSelectedDate(getLocalTomorrowISO());
  }, []);

  useEffect(() => {
    if (!selectedDate) return;

    let ignore = false;
    async function loadAvailability() {
      setLoading(true);
      setError("");
      setSelectedSlot(null);
      setBookingMessage("");
      setBookingError("");

      try {
        const res = await fetch(
          `${API_BASE}/api/availability?date=${encodeURIComponent(selectedDate)}`
        );
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("application/json")) {
          throw new Error("Unable to load live time slots right now.");
        }
        const data = await res.json();
        if (!ignore) {
          setSlots(Array.isArray(data.slots) ? data.slots : []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Failed to fetch live slot availability.");
          setSlots([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadAvailability();
    return () => {
      ignore = true;
    };
  }, [selectedDate]);

  function handleSlotPick(slotInfo) {
    setSelectedSlot(slotInfo);
    setBookingMessage("");
    setBookingError("");

    if (typeof onSelectSlot === "function") {
      onSelectSlot({
        moveDate: selectedDate,
        timeSlot: slotInfo.id,
        windowLabel: slotInfo.label,
        hours: slotInfo.hours,
      });
    }
  }

  async function handleReserveSlot(e) {
    e.preventDefault();
    if (!selectedSlot) return;

    setSubmitting(true);
    setBookingMessage("");
    setBookingError("");

    try {
      const res = await fetch(`${API_BASE}/api/enquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          moveDate: selectedDate,
          timeSlot: selectedSlot.id,
          message: `Slot reservation request: ${selectedDate} (${selectedSlot.label}: ${selectedSlot.hours})`,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json()
        : {};
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not reserve this slot.");
      }

      setBookingMessage(
        `Slot requested for ${selectedDate} (${selectedSlot.label}, ${selectedSlot.hours}). Our dispatch team will confirm shortly!`
      );
      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
    } catch (err) {
      setBookingError(err.message || "Failed to submit slot reservation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="live-availability"
      className="availability-section"
      aria-labelledby="availability-heading"
    >
      <div className="availability-container">
        <div className="availability-header">
          <span className="availability-tag">Live Dispatch Schedule</span>
          <h2 id="availability-heading" className="availability-title">
            Check <span>Live Date &amp; Time-Slot</span> Availability
          </h2>
          <p className="availability-subtitle">
            Pick your moving date to see real-time arrival windows and remaining
            crew spots before you lock in your booking.
          </p>
        </div>

        <div className="availability-card">
          <div className="availability-date-row">
            <label htmlFor="move-date-picker" className="availability-label">
              1. Choose Moving Date
            </label>
            <input
              id="move-date-picker"
              type="date"
              className="availability-date-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div className="availability-slots-block">
            <p className="availability-label">2. Select Arrival Time Slot</p>

            {loading && (
              <p className="availability-status" role="status">
                Checking live crew availability...
              </p>
            )}

            {!loading && error && (
              <p className="availability-error" role="alert">
                {error}
              </p>
            )}

            {!loading && !error && (
              <div className="availability-slots-grid">
                {TIME_SLOTS.map((slot) => {
                  const backendSlot = slots.find((s) => s.id === slot.id);
                  const capacity = backendSlot?.capacity ?? 2;
                  const booked = backendSlot?.bookedCount ?? 0;
                  const blocked = Boolean(backendSlot?.blocked);
                  const spotsLeft = Math.max(0, capacity - booked);
                  const isAvailable = !blocked && spotsLeft > 0;
                  const isSelected = selectedSlot?.id === slot.id;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() =>
                        handleSlotPick({ ...slot, spotsLeft, capacity })
                      }
                      className={[
                        "slot-option-btn",
                        isSelected ? "is-selected" : "",
                        !isAvailable ? "is-unavailable" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <span className="slot-name">{slot.label}</span>
                      <span className="slot-hours">{slot.hours}</span>
                      <span className="slot-spots">
                        {blocked
                          ? "Date Unavailable"
                          : spotsLeft > 0
                          ? `${spotsLeft} of ${capacity} crew slots open`
                          : "Fully Booked"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 3: Appears immediately when a time slot is clicked */}
          {selectedSlot && (
            <div className="slot-booking-panel" role="region" aria-live="polite">
              <h3 className="slot-booking-title">
                3. Reserve {selectedSlot.label} on {selectedDate} (
                {selectedSlot.hours})
              </h3>

              {bookingMessage && (
                <p className="slot-booking-success">{bookingMessage}</p>
              )}
              {bookingError && (
                <p className="availability-error">{bookingError}</p>
              )}

              <form className="slot-booking-form" onSubmit={handleReserveSlot}>
                <input
                  type="text"
                  placeholder="Your Full Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  className="slot-reserve-btn"
                  disabled={submitting}
                >
                  {submitting ? "Reserving Slot..." : "Hold This Moving Slot"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}