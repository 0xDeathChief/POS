
"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Printer,
  RotateCcw,
  Ruler,
} from "lucide-react";

type TaskItem = {
  id: number;
  productName: string;
  size: string;
  unit: string;
  quantity: string;
};

export default function TasksPage() {
  const [items, setItems] = useState<TaskItem[]>([
    {
      id: 1,
      productName: "",
      size: "",
      unit: "inch",
      quantity: "1",
    },
  ]);

  const [paperSize, setPaperSize] = useState("80mm");
  const [taskNumber, setTaskNumber] = useState("");
  const [currentDate, setCurrentDate] = useState("");
  const [nextId, setNextId] = useState(2);

  useEffect(() => {
    const now = new Date();

    setCurrentDate(
      now.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }) +
        " " +
        now.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
    );

    setTaskNumber(
      `TSK-${now.getFullYear()}${String(
        now.getMonth() + 1,
      ).padStart(2, "0")}${String(now.getDate()).padStart(
        2,
        "0",
      )}-${String(now.getHours()).padStart(2, "0")}${String(
        now.getMinutes(),
      ).padStart(2, "0")}`,
    );
  }, []);

  const updateItem = (
    id: number,
    field: keyof TaskItem,
    value: string,
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        id: nextId,
        productName: "",
        size: "",
        unit: "inch",
        quantity: "1",
      },
    ]);

    setNextId((current) => current + 1);
  };

  const removeItem = (id: number) => {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((item) => item.id !== id),
    );
  };

  const clearItems = () => {
    setItems([
      {
        id: nextId,
        productName: "",
        size: "",
        unit: "inch",
        quantity: "1",
      },
    ]);

    setNextId((current) => current + 1);
  };

  const handlePrint = () => {
    const hasValidItem = items.some(
      (item) =>
        item.productName.trim() !== "" &&
        item.size.trim() !== "",
    );

    if (!hasValidItem) {
      alert("Please enter at least one product name and size.");
      return;
    }

    window.print();
  };

  const totalQuantity = items.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0,
  );

  return (
    <div className="tasks-page">
      <div className="tasks-header">
        <div>
          <div className="tasks-title-row">
            <div className="tasks-title-icon">
              <Ruler size={24} />
            </div>

            <div>
              <h1>Product Size Tasks</h1>
              <p>
                Enter product sizes and print a thermal size slip.
              </p>
            </div>
          </div>
        </div>

        <div className="tasks-header-actions">
          <button
            type="button"
            className="tasks-button tasks-button-secondary"
            onClick={clearItems}
          >
            <RotateCcw size={17} />
            Clear
          </button>

          <button
            type="button"
            className="tasks-button tasks-button-primary"
            onClick={handlePrint}
          >
            <Printer size={18} />
            Print Slip
          </button>
        </div>
      </div>

      <div className="tasks-layout">
        <section className="tasks-form-card">
          <div className="tasks-card-heading">
            <div>
              <h2>Product Details</h2>
              <p>Add the products and measurements for this slip.</p>
            </div>

            <span className="tasks-count">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
          </div>

          <div className="tasks-paper-setting">
            <label htmlFor="tasks-paper-size">Printer Paper</label>

            <select
              id="tasks-paper-size"
              value={paperSize}
              onChange={(event) => setPaperSize(event.target.value)}
            >
              <option value="58mm">58mm Thermal</option>
              <option value="80mm">80mm Thermal</option>
            </select>
          </div>

          <div className="tasks-items">
            {items.map((item, index) => (
              <div className="tasks-item-row" key={item.id}>
                <div className="tasks-item-row-heading">
                  <span>ITEM {String(index + 1).padStart(2, "0")}</span>

                  <button
                    type="button"
                    className="tasks-remove-button"
                    onClick={() => removeItem(item.id)}
                    disabled={items.length === 1}
                    aria-label={`Remove item ${index + 1}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                <div className="tasks-field">
                  <label>Product Name</label>
                  <input
                    type="text"
                    placeholder="e.g. VCD, Duct, Grille"
                    value={item.productName}
                    onChange={(event) =>
                      updateItem(
                        item.id,
                        "productName",
                        event.target.value,
                      )
                    }
                  />
                </div>

                <div className="tasks-fields-grid">
                  <div className="tasks-field">
                    <label>Size</label>
                    <input
                      type="text"
                      placeholder="e.g. 24 x 24"
                      value={item.size}
                      onChange={(event) =>
                        updateItem(
                          item.id,
                          "size",
                          event.target.value,
                        )
                      }
                    />
                  </div>

                  <div className="tasks-field">
                    <label>Unit</label>
                    <select
                      value={item.unit}
                      onChange={(event) =>
                        updateItem(
                          item.id,
                          "unit",
                          event.target.value,
                        )
                      }
                    >
                      <option value="inch">Inch</option>
                      <option value="mm">Millimeter</option>
                      <option value="cm">Centimeter</option>
                      <option value="ft">Feet</option>
                      <option value="m">Meter</option>
                      <option value="sq.in">Sq. Inch</option>
                      <option value="sq.ft">Sq. Feet</option>
                      <option value="pcs">Pieces</option>
                    </select>
                  </div>

                  <div className="tasks-field">
                    <label>Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(
                          item.id,
                          "quantity",
                          event.target.value,
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="tasks-add-button"
            onClick={addItem}
          >
            <Plus size={18} />
            Add Another Product
          </button>
        </section>

        <section className="tasks-preview-card">
          <div className="tasks-card-heading">
            <div>
              <h2>Receipt Preview</h2>
              <p>This is how your thermal slip will print.</p>
            </div>
          </div>

          <div className="tasks-receipt-area">
            <div
              className={`tasks-receipt tasks-receipt-${paperSize}`}
            >
              <div className="receipt-center">
                <strong>MARVELLOUS ENGINEERS</strong>
                <span>HVAC BUSINESS SUITE</span>
                <div className="receipt-divider" />
                <strong>PRODUCT SIZE SLIP</strong>
              </div>

              <div className="receipt-meta">
                <div>
                  <span>Task No:</span>
                  <strong>{taskNumber || "TSK-0001"}</strong>
                </div>
                <div>
                  <span>Date:</span>
                  <strong>{currentDate || "--/--/----"}</strong>
                </div>
              </div>

              <div className="receipt-divider receipt-dashed" />

              {items.map((item, index) => (
                <div className="receipt-item" key={item.id}>
                  <strong>
                    {index + 1}. {item.productName || "Product Name"}
                  </strong>

                  <div className="receipt-item-detail">
                    <span>Size:</span>
                    <strong>
                      {item.size || "--"} {item.unit}
                    </strong>
                  </div>

                  <div className="receipt-item-detail">
                    <span>Qty:</span>
                    <strong>{item.quantity || "0"} pcs</strong>
                  </div>

                  {index !== items.length - 1 && (
                    <div className="receipt-divider receipt-dotted" />
                  )}
                </div>
              ))}

              <div className="receipt-divider" />

              <div className="receipt-total">
                <span>Total Quantity</span>
                <strong>{totalQuantity} pcs</strong>
              </div>

              <div className="receipt-center receipt-footer">
                <div className="receipt-divider" />
                <strong>THANK YOU</strong>
                <span>Please keep this slip for reference.</span>
              </div>
            </div>
          </div>

          <div className="tasks-preview-note">
            <Printer size={16} />
            <span>
              Select your thermal paper size before printing.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
