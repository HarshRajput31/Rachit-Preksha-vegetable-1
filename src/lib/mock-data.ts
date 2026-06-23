export type Category = "Leafy" | "Root" | "Fruits" | "Herbs";

export type Vegetable = {
  id: string;
  name: string;
  emoji: string;
  pricePerKg: number;
  stockKg: number;
  category: Category;
  status: "Active" | "Low Stock" | "Out";
  freshness: "Premium" | "Fresh" | "Daily";
};

export const vegetables: Vegetable[] = [
  { id: "v1", name: "Tomato", emoji: "🍅", pricePerKg: 28, stockKg: 540, category: "Fruits", status: "Active", freshness: "Fresh" },
  { id: "v2", name: "Onion", emoji: "🧅", pricePerKg: 32, stockKg: 320, category: "Root", status: "Active", freshness: "Fresh" },
  { id: "v3", name: "Spinach", emoji: "🥬", pricePerKg: 45, stockKg: 80, category: "Leafy", status: "Low Stock", freshness: "Premium" },
  { id: "v4", name: "Carrot", emoji: "🥕", pricePerKg: 40, stockKg: 210, category: "Root", status: "Active", freshness: "Premium" },
  { id: "v5", name: "Broccoli", emoji: "🥦", pricePerKg: 90, stockKg: 60, category: "Leafy", status: "Low Stock", freshness: "Premium" },
  { id: "v6", name: "Potato", emoji: "🥔", pricePerKg: 25, stockKg: 720, category: "Root", status: "Active", freshness: "Daily" },
  { id: "v7", name: "Lettuce", emoji: "🥬", pricePerKg: 60, stockKg: 0, category: "Leafy", status: "Out", freshness: "Premium" },
  { id: "v8", name: "Bell Pepper", emoji: "🫑", pricePerKg: 110, stockKg: 140, category: "Fruits", status: "Active", freshness: "Premium" },
];

export type Order = {
  id: string;
  customer: string;
  items: number;
  total: number;
  status: "Pending" | "Preparing" | "Out for Delivery" | "Delivered" | "Approved";
  time: string;
};

export const orders: Order[] = [
  { id: "#3421", customer: "Sarah J.", items: 3, total: 245, status: "Preparing", time: "17:30" },
  { id: "#3422", customer: "Toby R.", items: 5, total: 612, status: "Pending", time: "17:42" },
  { id: "#3423", customer: "Mike B.", items: 2, total: 88, status: "Out for Delivery", time: "16:10" },
  { id: "#3424", customer: "Riya K.", items: 7, total: 980, status: "Delivered", time: "14:55" },
  { id: "#3425", customer: "Ali N.", items: 4, total: 320, status: "Approved", time: "13:20" },
];

export const trackingSteps = [
  { label: "Submitted", time: "10:23", done: true },
  { label: "Viewed", time: "10:25", done: true },
  { label: "Approved", time: "11:00", done: true },
  { label: "Preparing", time: "17:30", done: true, active: true },
  { label: "Out for Delivery", time: "—", done: false },
  { label: "Delivered", time: "—", done: false },
];

export const notifications = [
  { id: "n1", icon: "📦", title: "Order #3421 Approved", body: "Your order is being prepared.", time: "2m", unread: true },
  { id: "n2", icon: "🚚", title: "Order #3419 Out for delivery", body: "Arriving by 6:30 PM.", time: "1h", unread: true },
  { id: "n3", icon: "🥬", title: "Fresh Spinach back in stock", body: "Premium quality, ₹45/kg", time: "3h", unread: false },
  { id: "n4", icon: "💸", title: "₹50 off on Root veggies", body: "Use code ROOT50 today.", time: "1d", unread: false },
];
