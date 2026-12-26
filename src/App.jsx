import React, { useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { Capacitor } from "@capacitor/core";
import { Link, NavLink, Route, Routes, useParams } from "react-router-dom";
import { products } from "./data/products.js";
import { getNextOrderStatuses } from "./data/orderStatuses.js";
import { getNextServiceStatuses } from "./data/serviceStatuses.js";
import { isValidDeliveryAddress } from "./data/deliveryAddress.js";
import {
  getRazorpayErrorMessage,
  getRazorpayPaymentResponse,
} from "./data/razorpayPaymentResponse.js";
import {
  DEFAULT_DEALER_DISCOUNT_PERCENT,
  getDiscountPercent,
  getDefaultWholesalePrice,
  getProductUnitPrice,
} from "./data/pricing.js";
import { registerPushNotifications } from "./pushNotifications.js";
import { postApiRequest } from "./apiClient.js";
import {
  auth,
  db,
  firebaseConfigured,
  missingFirebaseConfig,
} from "./firebase.js";

const categories = ["All", "Purifiers", "Dispensers", "Pumps", "Filters", "Spares"];
const CART_STORAGE_KEY = "pureflow-cart";
const ServiceLocationMap = React.lazy(
  () => import("./components/ServiceLocationMap.jsx"),
);

function readStoredCart() {
  try {
    const storedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!storedCart) {
      return { items: {}, notice: null };
    }

    const items = JSON.parse(storedCart);
    const productIds = new Set(products.map((product) => product.id));
    const validCart =
      items &&
      typeof items === "object" &&
      !Array.isArray(items) &&
      Object.entries(items).every(
        ([productId, quantity]) =>
          productIds.has(productId) && Number.isInteger(quantity) && quantity > 0,
      );

    if (!validCart) {
      throw new Error("Saved cart data is invalid.");
    }

    return { items, notice: null };
  } catch (error) {
    console.error("Could not load the saved cart.", error);
    return {
      items: {},
      notice: "The saved cart could not be loaded. A new empty cart was started.",
    };
  }
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(price);
}

function formatProductPrice(unitPrice, userProfile, wholesalePricesLoading) {
  if (unitPrice !== null) {
    return formatPrice(unitPrice);
  }
  if (
    wholesalePricesLoading &&
    userProfile?.role === "dealer" &&
    userProfile.status === "approved"
  ) {
    return "Loading wholesale price…";
  }
  return "Wholesale price unavailable";
}

function SiteHeader({ cartItemCount }) {
  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="PureFlow home">
        <span className="brand-mark" aria-hidden="true">
          P
        </span>
        <span>PureFlow</span>
      </Link>
      <div className="header-actions">
        <span className="header-note">Water care, made simple</span>
        <Link
          className="header-cart"
          to="/cart"
          aria-label={`Cart, ${cartItemCount} ${cartItemCount === 1 ? "item" : "items"}`}
        >
          Cart <span className="cart-count">{cartItemCount}</span>
        </Link>
      </div>
    </header>
  );
}

function ProductCard({
  product,
  quantity,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  onAddToCart,
}) {
  const unitPrice = getProductUnitPrice(product, userProfile, wholesalePrices);
  const isApprovedDealer =
    userProfile?.role === "dealer" && userProfile.status === "approved";

  return (
    <article className="product-card">
      <Link
        className="product-image-link"
        to={`/products/${product.id}`}
        aria-label={`View ${product.name} details`}
      >
        <ProductArt product={product} decorative />
      </Link>
      <div className="product-info">
        <p className="product-category">{product.category}</p>
        <Link className="product-name-link" to={`/products/${product.id}`}>
          <h3>{product.name}</h3>
        </Link>
        <p className="product-description">{product.description}</p>
        <ProductPrice
          product={product}
          unitPrice={unitPrice}
          isApprovedDealer={isApprovedDealer}
          isLoading={wholesalePricesLoading}
        />
        <button
          className="add-cart-button"
          type="button"
          aria-label={`Add ${product.name} to cart`}
          onClick={() => onAddToCart(product.id)}
        >
          {quantity > 0 ? `Add another (${quantity} in cart)` : "Add to cart"}
        </button>
      </div>
    </article>
  );
}

function ProductIllustration({ product }) {
  const productArtByCategory = {
    Purifiers: (
      <g>
        <rect x="42" y="12" width="76" height="126" rx="15" fill="#fff" stroke="#a9cdb2" strokeWidth="3" />
        <rect x="54" y="24" width="52" height="43" rx="8" fill="#e9f6ed" />
        <rect x="66" y="35" width="28" height="18" rx="4" fill="#15803d" opacity=".88" />
        <circle cx="80" cy="89" r="4" fill="#39a66a" />
        <path d="M61 106h38M61 116h28" stroke="#a9cdb2" strokeLinecap="round" strokeWidth="4" />
        <path d="M118 44h9v21h-9" fill="#d6ece0" stroke="#78ae8a" strokeWidth="3" />
      </g>
    ),
    Dispensers: (
      <g>
        <path d="M64 20h32l8 43H56z" fill="#d8f0e4" stroke="#72aa85" strokeWidth="3" />
        <path d="M72 20v-7h16v7" fill="none" stroke="#72aa85" strokeWidth="3" />
        <rect x="47" y="62" width="66" height="75" rx="12" fill="#fff" stroke="#8bbd99" strokeWidth="3" />
        <rect x="59" y="74" width="42" height="35" rx="7" fill="#e9f6ed" />
        <path d="M80 111v12M73 123h14" stroke="#15803d" strokeLinecap="round" strokeWidth="4" />
        <path d="M59 58h42" stroke="#78ae8a" strokeWidth="4" />
      </g>
    ),
    Pumps: (
      <g>
        <rect x="37" y="46" width="86" height="68" rx="18" fill="#fff" stroke="#927faf" strokeWidth="3" />
        <circle cx="79" cy="80" r="22" fill="#f4f1fb" stroke="#927faf" strokeWidth="3" />
        <circle cx="79" cy="80" r="7" fill="#695788" />
        <path d="M79 58v15m22 7H86M79 102V87M57 80h15" stroke="#927faf" strokeLinecap="round" strokeWidth="4" />
        <path d="M50 46V32h28V20h21" fill="none" stroke="#927faf" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
        <path d="M48 114v12h64v-12" fill="none" stroke="#927faf" strokeLinecap="round" strokeWidth="4" />
      </g>
    ),
    Filters: (
      <g>
        {[44, 72, 100].map((x, index) => (
          <g key={x}>
            <rect x={x} y={35 + (index === 1 ? -8 : 0)} width="21" height="83" rx="10" fill="#fff" stroke="#c5a86d" strokeWidth="3" />
            <rect x={x + 4} y={49 + (index === 1 ? -8 : 0)} width="13" height="7" rx="3" fill="#f2d98e" />
            <path d={`M${x + 5} ${75 + (index === 1 ? -8 : 0)}h11`} stroke="#c5a86d" strokeLinecap="round" strokeWidth="3" />
            <rect x={x + 6} y="117" width="9" height="9" rx="2" fill="#c5a86d" />
          </g>
        ))}
        <path d="M43 127h80" stroke="#c5a86d" strokeLinecap="round" strokeWidth="4" />
      </g>
    ),
    Spares: (
      <g>
        <path d="M101 28a28 28 0 0 0-36 35l-27 27a13 13 0 0 0 18 18l27-27a28 28 0 0 0 35-36L102 61 88 47z" fill="#fff" stroke="#ba8073" strokeLinejoin="round" strokeWidth="4" />
        <circle cx="51" cy="99" r="4" fill="#ba8073" />
        <path d="M85 75l16 16" stroke="#f1d2cb" strokeLinecap="round" strokeWidth="6" />
      </g>
    ),
  };

  return (
    <svg
      className="product-art-illustration"
      viewBox="0 0 160 150"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="80" cy="139" rx="48" ry="5" fill="rgba(18,22,20,.12)" />
      {productArtByCategory[product.category] || productArtByCategory.Purifiers}
    </svg>
  );
}

function ProductArt({ product, className = "", decorative = false }) {
  const [imageFailed, setImageFailed] = useState(false);
  const artClass = `product-art product-art-${product.category.toLowerCase()} ${className}`;

  useEffect(() => {
    setImageFailed(false);
  }, [product.imageUrl, product.id]);

  if (product.imageUrl && !imageFailed) {
    return (
      <img
        className={`product-photo ${artClass}`}
        src={product.imageUrl}
        alt={decorative ? "" : product.name}
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <div
      className={artClass}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `${product.name} illustration`}
      aria-hidden={decorative ? "true" : undefined}
    >
      <ProductIllustration product={product} />
      <span className="product-art-caption">{product.category} illustration</span>
    </div>
  );
}

function ProductPrice({
  product,
  unitPrice,
  isApprovedDealer,
  isLoading,
  detail = false,
}) {
  const priceClass = detail ? "detail-price" : "product-price";

  if (!isApprovedDealer) {
    return (
      <p className={priceClass}>
        {unitPrice === null
          ? formatProductPrice(unitPrice, null, isLoading)
          : formatPrice(unitPrice)}
      </p>
    );
  }

  if (unitPrice === null) {
    return (
      <p className={priceClass}>
        {isLoading ? "Loading dealer price…" : "Dealer price unavailable"}
      </p>
    );
  }

  const discountPercent = getDiscountPercent(product.price, unitPrice);
  return (
    <div className={`dealer-price-block${detail ? " dealer-price-block-detail" : ""}`}>
      <p className={priceClass}>{formatPrice(unitPrice)} dealer price</p>
      <p className="dealer-price-details">
        <del>{formatPrice(product.price)}</del>
        <span>{discountPercent}% off · save {formatPrice(product.price - unitPrice)}</span>
      </p>
    </div>
  );
}

function ProductGrid({
  items,
  cartItems,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  onAddToCart,
}) {
  if (items.length === 0) {
    return (
      <div className="empty-state" role="status">
        <h2>No products found</h2>
        <p>Try another search or choose a different category.</p>
      </div>
    );
  }

  return (
    <div className="product-grid">
      {items.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          quantity={cartItems[product.id] || 0}
          userProfile={userProfile}
          wholesalePrices={wholesalePrices}
          wholesalePricesLoading={wholesalePricesLoading}
          onAddToCart={onAddToCart}
        />
      ))}
    </div>
  );
}

function HomePage({
  cartItemCount,
  cartItems,
  products,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  onAddToCart,
}) {
  const featuredProducts = products.filter((product) => product.featured);

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">Good water starts here</p>
        <h1 id="hero-title">Better water, every day.</h1>
        <p className="hero-copy">
          Find a purifier and water care essentials that fit your home.
        </p>
        <Link className="primary-button" to="/catalog">
          Shop all products <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="home-products" aria-labelledby="featured-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Picked for your home</p>
            <h2 id="featured-title">Popular products</h2>
          </div>
          <Link className="text-link" to="/catalog">
            View all
          </Link>
        </div>
        <ProductGrid
          items={featuredProducts}
          cartItems={cartItems}
          userProfile={userProfile}
          wholesalePrices={wholesalePrices}
          wholesalePricesLoading={wholesalePricesLoading}
          onAddToCart={onAddToCart}
        />
      </section>
    </main>
  );
}

function CatalogPage({
  cartItemCount,
  cartItems,
  products,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  catalogNotice,
  onAddToCart,
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const normalizedQuery = query.trim().toLowerCase();
  const visibleProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === "All" || product.category === selectedCategory;
    const matchesQuery =
      !normalizedQuery ||
      `${product.name} ${product.category} ${product.description}`
        .toLowerCase()
        .includes(normalizedQuery);

    return matchesCategory && matchesQuery;
  });

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="catalog" aria-labelledby="catalog-title">
        <p className="eyebrow">The PureFlow collection</p>
        <h1 id="catalog-title">Shop products</h1>
        {catalogNotice && (
          <p className="demo-notice" role="status">{catalogNotice}</p>
        )}
        <label className="search-field">
          <span className="search-icon" aria-hidden="true">
            ⌕
          </span>
          <span className="visually-hidden">Search products</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search purifiers, filters and more"
          />
        </label>
        <div className="category-list" aria-label="Filter by category">
          {categories.map((category) => (
            <button
              className={`category-chip${selectedCategory === category ? " category-chip-active" : ""}`}
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="catalog-count" aria-live="polite">
          {visibleProducts.length} products
        </div>
        <ProductGrid
          items={visibleProducts}
          cartItems={cartItems}
          userProfile={userProfile}
          wholesalePrices={wholesalePrices}
          wholesalePricesLoading={wholesalePricesLoading}
          onAddToCart={onAddToCart}
        />
      </section>
    </main>
  );
}

function getAuthErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "That email already has an account. Try signing in.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
  };

  return messages[error.code] || error.message || "Authentication failed. Try again.";
}

function AccountPage({
  cartItemCount,
  authUser,
  userProfile,
  authLoading,
  authError,
  onSignIn,
  onSignUp,
  onSignOut,
  onUpdateProfile,
}) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
    role: "customer",
  });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [pushError, setPushError] = useState("");
  const [pushMessage, setPushMessage] = useState("");
  const [isEnablingPush, setIsEnablingPush] = useState(false);

  useEffect(() => {
    setProfileName(userProfile?.displayName || "");
    setProfilePhone(userProfile?.phone || "");
  }, [userProfile?.displayName, userProfile?.phone]);

  const updateForm = (event) => {
    setForm((currentForm) => ({
      ...currentForm,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      if (mode === "login") {
        await onSignIn(form);
      } else {
        await onSignUp(form);
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setFormError("");
    try {
      await onSignOut();
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");
    setIsSavingProfile(true);
    try {
      await onUpdateProfile(profileName, profilePhone);
      setProfileMessage("Your profile name was updated.");
    } catch (error) {
      setProfileError(error.message || "Your profile could not be updated.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleEnablePush = async () => {
    setPushError("");
    setPushMessage("");
    setIsEnablingPush(true);
    try {
      const message = await registerPushNotifications(authUser);
      setPushMessage(message);
    } catch (error) {
      console.error("Could not register push notifications.", error);
      setPushError(error.message || "Push notifications could not be enabled.");
    } finally {
      setIsEnablingPush(false);
    }
  };

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="account-page" aria-labelledby="account-title">
        <p className="eyebrow">Your PureFlow account</p>
        <h1 id="account-title">Your account</h1>
        {!firebaseConfigured ? (
          <div className="setup-message" role="status">
            <h2>Firebase setup is needed</h2>
            <p>
              Copy <code>.env.example</code> to <code>.env.local</code>, fill in
              these Firebase web app settings, then restart the dev server:
            </p>
            <ul>
              {missingFirebaseConfig.map((key) => (
                <li key={key}>
                  <code>{key}</code>
                </li>
              ))}
            </ul>
            <p>
              Enable Email/Password sign-in in Firebase Authentication and
              publish <code>firestore.rules</code> in your Firebase project.
              Do not put an Admin SDK service-account key in this file.
            </p>
          </div>
        ) : authLoading ? (
          <div className="empty-state" role="status">
            Checking your account…
          </div>
        ) : authUser && userProfile ? (
          <div className="profile-card">
            <h2>Hello, {userProfile.displayName}</h2>
            <p>{authUser.email}</p>
            <form className="auth-form profile-edit-form" onSubmit={handleProfileSubmit}>
              <label>
                Display name
                <input
                  autoComplete="name"
                  maxLength={80}
                  minLength={1}
                  onChange={(event) => setProfileName(event.target.value)}
                  required
                  value={profileName}
                />
              </label>
              <label>
                Phone for SMS updates
                <input
                  autoComplete="tel"
                  maxLength={20}
                  onChange={(event) => setProfilePhone(event.target.value)}
                  placeholder="+91 98765 43210"
                  type="tel"
                  value={profilePhone}
                />
              </label>
              {profileError && (
                <p className="form-error" role="alert">{profileError}</p>
              )}
              {profileMessage && (
                <p className="success-message" role="status">{profileMessage}</p>
              )}
              <button
                className="secondary-button"
                disabled={isSavingProfile}
                type="submit"
              >
                {isSavingProfile ? "Saving…" : "Save profile"}
              </button>
            </form>
            <dl className="profile-details">
              <div>
                <dt>Role</dt>
                <dd>{userProfile.role}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{userProfile.status}</dd>
              </div>
            </dl>
            {userProfile.role === "dealer" && userProfile.status === "pending" && (
              <p className="pending-message" role="status">
                Your dealer application is waiting for admin approval.
              </p>
            )}
            {userProfile.role === "dealer" &&
              userProfile.status === "approved" && (
                <p className="dealer-pricing-note" role="status">
                  Dealer prices are shown below customer retail. Each product shows its exact discount and savings; the initial price is 20% off. Minimum order: 5 units per product.
                </p>
              )}
            {userProfile.role === "admin" && (
              <p className="profile-note">
                Admin access is managed directly in Firebase.
              </p>
            )}
            {userProfile.role === "admin" ? (
              <Link className="account-action-link" to="/admin">
                Open admin panel
              </Link>
            ) : (
              <>
                <Link className="account-action-link" to="/orders">
                  View order history
                </Link>
                {userProfile.role === "customer" &&
                  userProfile.status === "active" && (
                    <Link className="account-action-link" to="/service">
                      Book a service visit
                    </Link>
                  )}
              </>
            )}
            {Capacitor.isNativePlatform() && (
              <div className="push-settings">
                {pushError && <p className="form-error" role="alert">{pushError}</p>}
                {pushMessage && (
                  <p className="success-message" role="status">{pushMessage}</p>
                )}
                <button
                  className="secondary-button"
                  disabled={isEnablingPush}
                  type="button"
                  onClick={handleEnablePush}
                >
                  {isEnablingPush ? "Enabling…" : "Enable push notifications"}
                </button>
              </div>
            )}
            <button
              className="secondary-button"
              type="button"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        ) : authUser ? (
          <div className="setup-message" role="alert">
            <h2>Account profile unavailable</h2>
            <p>
              {authError ||
                "The signed-in account does not have a readable Firestore user profile."}
            </p>
            <button
              className="secondary-button"
              type="button"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="auth-card">
            <div className="auth-mode-switch" aria-label="Account action">
              <button
                className={mode === "login" ? "mode-active" : ""}
                type="button"
                aria-pressed={mode === "login"}
                onClick={() => {
                  setMode("login");
                  setFormError("");
                }}
              >
                Log in
              </button>
              <button
                className={mode === "signup" ? "mode-active" : ""}
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setFormError("");
                }}
              >
                Create account
              </button>
            </div>
            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <>
                  <label>
                    Name
                    <input
                      autoComplete="name"
                      maxLength={80}
                      name="displayName"
                      onChange={updateForm}
                      required
                      value={form.displayName}
                    />
                  </label>
                  <label>
                    Account type
                    <select name="role" onChange={updateForm} value={form.role}>
                      <option value="customer">Customer</option>
                      <option value="dealer">Dealer</option>
                    </select>
                  </label>
                  {form.role === "dealer" && (
                    <p className="pending-message">
                      Dealer accounts stay pending until an admin approves them.
                    </p>
                  )}
                </>
              )}
              <label>
                Email
                <input
                  autoComplete="email"
                  name="email"
                  onChange={updateForm}
                  required
                  type="email"
                  value={form.email}
                />
              </label>
              <label>
                Password
                <input
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={6}
                  name="password"
                  onChange={updateForm}
                  required
                  type="password"
                  value={form.password}
                />
              </label>
              {(formError || authError) && (
                <p className="form-error" role="alert">
                  {formError || authError}
                </p>
              )}
              <button
                className="primary-button auth-submit"
                disabled={isSubmitting}
                type="submit"
              >
                {isSubmitting
                  ? "Please wait…"
                  : mode === "login"
                    ? "Log in"
                    : "Create account"}
              </button>
            </form>
          </div>
        )}
      </section>
    </main>
  );
}

function getTimestampValue(timestamp) {
  return typeof timestamp?.toMillis === "function" ? timestamp.toMillis() : 0;
}

function formatOrderDate(timestamp) {
  if (typeof timestamp?.toDate !== "function") {
    return "Date unavailable";
  }
  return timestamp.toDate().toLocaleString("en-IN");
}

function formatOrderTotal(totalPaise) {
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0) {
    return "Total unavailable";
  }
  return formatPrice(totalPaise / 100);
}

function getOpenStreetMapUrl(location) {
  if (
    !location ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    return null;
  }

  return `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`;
}

function DeliveryAddressDetails({ deliveryAddress }) {
  if (!deliveryAddress || typeof deliveryAddress !== "object") {
    return null;
  }

  const mapUrl = getOpenStreetMapUrl(deliveryAddress.location);
  return (
    <div className="order-delivery">
      <strong>Delivery address</strong>
      <p>
        {deliveryAddress.name} · {deliveryAddress.phone}
        <br />
        {deliveryAddress.address}, {deliveryAddress.city},{" "}
        {deliveryAddress.state} {deliveryAddress.pinCode}
      </p>
      {mapUrl && (
        <a href={mapUrl} rel="noreferrer" target="_blank">
          Open map pin
        </a>
      )}
    </div>
  );
}

function ServicePage({
  cartItemCount,
  authUser,
  userProfile,
  authLoading,
}) {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [bookingsError, setBookingsError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    serviceType: "installation",
    phone: "",
    address: "",
    location: null,
    preferredDate: "",
    notes: "",
  });

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }
    if (!authUser || userProfile?.role !== "customer") {
      setBookings([]);
      setIsLoading(false);
      return undefined;
    }
    if (!db) {
      setBookingsError(
        "Service booking is unavailable because Firestore is not configured.",
      );
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    setBookingsError("");
    const bookingsQuery = query(
      collection(db, "serviceBookings"),
      where("customerUid", "==", authUser.uid),
      limit(50),
    );

    return onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const nextBookings = snapshot.docs
          .map((bookingDocument) => ({
            ...bookingDocument.data(),
            bookingId: bookingDocument.id,
          }))
          .sort(
            (left, right) =>
              getTimestampValue(right.createdAt) -
              getTimestampValue(left.createdAt),
          );
        setBookings(nextBookings);
        setIsLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load live service bookings.", snapshotError);
        setBookingsError(
          "Service bookings could not be loaded. Check Firestore access.",
        );
        setIsLoading(false);
      },
    );
  }, [authLoading, authUser, userProfile]);

  const updateForm = (event) => {
    setForm((currentForm) => ({
      ...currentForm,
      [event.target.name]: event.target.value,
    }));
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const token = await authUser.getIdToken();
      const result = await postApiRequest(
        "/api/services/create-booking",
        token,
        form,
      );
      setMessage(
        `Service request received. Booking ID: ${result.bookingId}. ${result.notificationWarning || ""}`.trim(),
      );
      setForm((currentForm) => ({
        ...currentForm,
        address: "",
        location: null,
        preferredDate: "",
        notes: "",
      }));
    } catch (requestError) {
      setError(requestError.message || "The service request could not be sent.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const today = new Date();
  const minimumDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="orders-page service-page" aria-labelledby="service-title">
        <p className="eyebrow">Help with your purifier</p>
        <h1 id="service-title">Service booking</h1>
        {authLoading || isLoading ? (
          <div className="empty-state" role="status">
            Loading service bookings…
          </div>
        ) : !authUser ? (
          <div className="empty-state">
            <p>Log in as a customer to book a service visit.</p>
            <Link className="primary-button" to="/account">
              Go to account
            </Link>
          </div>
        ) : userProfile?.role !== "customer" ||
          userProfile.status !== "active" ? (
          <div className="setup-message" role="alert">
            <p>Service booking is available to active customer accounts.</p>
          </div>
        ) : (
          <>
            <form className="auth-form service-form" onSubmit={submitBooking}>
              <label>
                Service needed
                <select
                  name="serviceType"
                  onChange={updateForm}
                  value={form.serviceType}
                >
                  <option value="installation">New installation</option>
                  <option value="repair">Repair</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </label>
              <label>
                Contact phone
                <input
                  autoComplete="tel"
                  name="phone"
                  onChange={updateForm}
                  required
                  type="tel"
                  value={form.phone}
                />
              </label>
              <label>
                Service address
                <textarea
                  autoComplete="street-address"
                  maxLength={500}
                  name="address"
                  onChange={updateForm}
                  required
                  rows={3}
                  value={form.address}
                />
              </label>
              <React.Suspense
                fallback={
                  <div className="empty-state" role="status">
                    Loading map…
                  </div>
                }
              >
                <ServiceLocationMap
                  location={form.location}
                  onPick={(location) =>
                    setForm((currentForm) => ({ ...currentForm, location }))
                  }
                />
              </React.Suspense>
              <label>
                Preferred date
                <input
                  min={minimumDate}
                  name="preferredDate"
                  onChange={updateForm}
                  required
                  type="date"
                  value={form.preferredDate}
                />
              </label>
              <label>
                Notes (optional)
                <textarea
                  maxLength={1000}
                  name="notes"
                  onChange={updateForm}
                  rows={3}
                  value={form.notes}
                />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              {message && <p className="success-message" role="status">{message}</p>}
              <button
                className="primary-button auth-submit"
                disabled={isSubmitting}
                type="submit"
              >
                {isSubmitting ? "Sending request…" : "Request service"}
              </button>
            </form>

            <section className="service-history" aria-labelledby="service-history-title">
              <h2 id="service-history-title">Your service requests</h2>
              {bookingsError ? (
                <p className="form-error" role="alert">{bookingsError}</p>
              ) : bookings.length === 0 ? (
                <div className="empty-state" role="status">
                  No service requests yet.
                </div>
              ) : (
                <div className="order-list">
                  {bookings.map((booking) => (
                    <article className="order-card" key={booking.bookingId}>
                      <div className="order-card-heading">
                        <div>
                          <p className="product-category">Booking ID</p>
                          <h2>{booking.bookingId}</h2>
                        </div>
                        <span className="order-status">{booking.status}</span>
                      </div>
                      <p className="order-date">
                        {booking.serviceType} · Preferred {booking.preferredDate}
                      </p>
                      <p className="service-address">{booking.address}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function OrdersPage({ cartItemCount, authUser, userProfile, authLoading, authError }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }
    if (!authUser || !userProfile) {
      setOrders([]);
      setIsLoading(false);
      return undefined;
    }
    if (!db) {
      setError("Order history is unavailable because Firestore is not configured.");
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    setError("");
    const ordersQuery = query(
      collection(db, "orders"),
      where("customerUid", "==", authUser.uid),
      limit(100),
    );

    return onSnapshot(
      ordersQuery,
      (snapshot) => {
        const nextOrders = snapshot.docs
          .map((orderDocument) => ({
            ...orderDocument.data(),
            orderId: orderDocument.id,
          }))
          .sort(
            (left, right) =>
              getTimestampValue(right.createdAt) -
              getTimestampValue(left.createdAt),
          );
        setOrders(nextOrders);
        setIsLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load live order history.", snapshotError);
        setError("Order history could not be loaded. Check your connection and Firestore rules.");
        setIsLoading(false);
      },
    );
  }, [authLoading, authUser, userProfile]);

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="orders-page" aria-labelledby="orders-title">
        <p className="eyebrow">Your purchases</p>
        <h1 id="orders-title">Order history</h1>
        {authLoading || isLoading ? (
          <div className="empty-state" role="status">
            Loading orders…
          </div>
        ) : !authUser ? (
          <div className="empty-state">
            <p>Log in to see orders placed by your account.</p>
            <Link className="primary-button" to="/account">
              Go to account
            </Link>
          </div>
        ) : error || authError ? (
          <div className="form-error" role="alert">
            {error || authError}
          </div>
        ) : orders.length === 0 ? (
          <div className="empty-state" role="status">
            <h2>No orders yet</h2>
            <p>Your placed orders will appear here and update automatically.</p>
            <Link className="primary-button" to="/catalog">
              Browse products
            </Link>
          </div>
        ) : (
          <div className="order-list">
            {orders.map((order) => (
              <article className="order-card" key={order.orderId}>
                <div className="order-card-heading">
                  <div>
                    <p className="product-category">Order ID</p>
                    <h2>{order.orderId}</h2>
                  </div>
                  <span
                    className={`order-status order-status-${String(order.status).toLowerCase()}`}
                  >
                    {order.status}
                  </span>
                </div>
                <p className="order-date">{formatOrderDate(order.createdAt)}</p>
                <DeliveryAddressDetails
                  deliveryAddress={order.deliveryAddress}
                />
                <ul className="order-items">
                  {(Array.isArray(order.items) ? order.items : []).map((item) => (
                    <li key={item.productId}>
                      {item.name} × {item.quantity}
                    </li>
                  ))}
                </ul>
                <p className="order-total">
                  Total: {formatOrderTotal(order.totalPaise)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

async function postAdminRequest(url, authUser, payload) {
  const token = await authUser.getIdToken();
  return postApiRequest(url, token, payload);
}

function ProductImageEditor({ product, isPending, error, onSave }) {
  const [imageUrl, setImageUrl] = useState(product.imageUrl || "");

  useEffect(() => {
    setImageUrl(product.imageUrl || "");
  }, [product.imageUrl]);

  const submitImageUrl = (event) => {
    event.preventDefault();
    onSave(imageUrl.trim());
  };

  return (
    <article className="admin-card product-image-card">
      <div className="product-image-details">
        <h3>{product.name}</h3>
        <p>{product.category} · {formatPrice(product.price)}</p>
        {product.imageUrl ? (
          <a href={product.imageUrl} rel="noreferrer" target="_blank">
            View current image
          </a>
        ) : (
          <p>No Cloudinary image set.</p>
        )}
      </div>
      <form className="product-image-form" onSubmit={submitImageUrl}>
        <label>
          Cloudinary image URL
          <input
            maxLength={2048}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://res.cloudinary.com/..."
            required
            type="url"
            value={imageUrl}
          />
        </label>
        <div className="admin-actions">
          <button
            className="admin-action"
            disabled={isPending || !imageUrl.trim()}
            type="submit"
          >
            {isPending ? "Saving…" : "Save image URL"}
          </button>
          {product.imageUrl && (
            <button
              className="admin-action admin-action-danger"
              disabled={isPending}
              onClick={() => onSave(null)}
              type="button"
            >
              {isPending ? "Saving…" : "Remove image"}
            </button>
          )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </article>
  );
}

function WholesalePriceEditor({ product, priceData, isPending, onSave }) {
  const [price, setPrice] = useState(
    String(priceData?.price ?? getDefaultWholesalePrice(product.price)),
  );

  useEffect(() => {
    setPrice(
      String(priceData?.price ?? getDefaultWholesalePrice(product.price)),
    );
  }, [priceData?.price, product.price]);

  const submitPrice = (event) => {
    event.preventDefault();
    onSave(Number(price));
  };

  return (
    <article className="admin-card product-image-card">
      <div className="product-image-details">
        <h3>{product.name}</h3>
        <p>{product.category} · Customer retail {formatPrice(product.price)}</p>
        <p>
          {priceData?.price
            ? `Current dealer price: ${formatPrice(priceData.price)} · ${getDiscountPercent(product.price, priceData.price)}% below retail`
            : `Suggested ${DEFAULT_DEALER_DISCOUNT_PERCENT}% discount: ${formatPrice(getDefaultWholesalePrice(product.price))}`}
        </p>
      </div>
      <form className="product-image-form" onSubmit={submitPrice}>
        <label>
          Dealer price (rupees)
          <input
            min="1"
            max={product.price - 1}
            onChange={(event) => setPrice(event.target.value)}
            required
            step="1"
            type="number"
            value={price}
          />
        </label>
        <button className="admin-action" disabled={isPending} type="submit">
          {isPending ? "Saving…" : "Save dealer price"}
        </button>
      </form>
    </article>
  );
}

function AdminPage({
  cartItemCount,
  authUser,
  userProfile,
  authLoading,
  products,
  wholesalePrices,
  onProductImageUpdated,
}) {
  const [orders, setOrders] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [serviceBookings, setServiceBookings] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [dealersLoading, setDealersLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [dealersError, setDealersError] = useState("");
  const [servicesError, setServicesError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionErrorId, setActionErrorId] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");

  useEffect(() => {
    if (authLoading || !authUser || userProfile?.role !== "admin" || !db) {
      setOrdersLoading(false);
      setDealersLoading(false);
      setServicesLoading(false);
      return undefined;
    }

    setOrdersLoading(true);
    setDealersLoading(true);
    setServicesLoading(true);
    setOrdersError("");
    setDealersError("");
    setServicesError("");

    const ordersUnsubscribe = onSnapshot(
      query(collection(db, "orders"), limit(100)),
      (snapshot) => {
        const nextOrders = snapshot.docs
          .map((orderDocument) => ({
            ...orderDocument.data(),
            orderId: orderDocument.id,
          }))
          .sort(
            (left, right) =>
              getTimestampValue(right.createdAt) -
              getTimestampValue(left.createdAt),
          );
        setOrders(nextOrders);
        setOrdersLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load live admin orders.", snapshotError);
        setOrdersError("Orders could not be loaded. Check admin Firestore access.");
        setOrdersLoading(false);
      },
    );

    const dealersUnsubscribe = onSnapshot(
      query(collection(db, "users"), where("role", "==", "dealer"), limit(100)),
      (snapshot) => {
        setDealers(
          snapshot.docs
            .map((dealerDocument) => ({
              ...dealerDocument.data(),
              uid: dealerDocument.id,
            }))
            .filter((dealer) => dealer.status === "pending"),
        );
        setDealersLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load pending dealers.", snapshotError);
        setDealersError("Dealer applications could not be loaded.");
        setDealersLoading(false);
      },
    );

    const servicesUnsubscribe = onSnapshot(
      query(collection(db, "serviceBookings"), limit(100)),
      (snapshot) => {
        const nextBookings = snapshot.docs
          .map((bookingDocument) => ({
            ...bookingDocument.data(),
            bookingId: bookingDocument.id,
          }))
          .sort(
            (left, right) =>
              getTimestampValue(right.createdAt) -
              getTimestampValue(left.createdAt),
          );
        setServiceBookings(nextBookings);
        setServicesLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load live service bookings for admin.", snapshotError);
        setServicesError("Service requests could not be loaded.");
        setServicesLoading(false);
      },
    );

    return () => {
      ordersUnsubscribe();
      dealersUnsubscribe();
      servicesUnsubscribe();
    };
  }, [authLoading, authUser, userProfile]);

  const runAdminAction = async (actionId, url, payload, successMessage) => {
    setPendingAction(actionId);
    setActionError("");
    setActionErrorId("");
    setActionMessage("");
    try {
      const result = await postAdminRequest(url, authUser, payload);
      setActionMessage(
        result.notificationWarning
          ? `${successMessage} ${result.notificationWarning}`
          : successMessage,
      );
      return result;
    } catch (error) {
      setActionError(error.message || "The admin action could not be completed.");
      setActionErrorId(actionId);
      return null;
    } finally {
      setPendingAction("");
    }
  };

  if (authLoading) {
    return (
      <main className="page-shell">
        <SiteHeader cartItemCount={cartItemCount} />
        <div className="empty-state" role="status">
          Checking admin access…
        </div>
      </main>
    );
  }

  if (!authUser || userProfile?.role !== "admin") {
    return (
      <main className="page-shell">
        <SiteHeader cartItemCount={cartItemCount} />
        <div className="setup-message" role="alert">
          <p>Please sign in with an admin account</p>
          <Link className="text-link" to="/account">
            Go to account
          </Link>
        </div>
      </main>
    );
  }

  const pendingDealers = dealers.filter((dealer) => dealer.status === "pending");

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="admin-page" aria-labelledby="admin-title">
        <p className="eyebrow">PureFlow staff</p>
        <h1 id="admin-title">Admin desk</h1>
        <p className="admin-intro">
          Order and dealer lists update live from Firestore.
        </p>
        <details className="admin-guide" open>
          <summary>Admin panel guide</summary>
          <ul>
            <li><strong>Dealer applications:</strong> approve or reject pending dealer accounts.</li>
            <li><strong>Service desk:</strong> review addresses, phone numbers, selected map pins, and move requests through Requested, Scheduled, Completed, or Cancelled.</li>
            <li><strong>Product image URLs:</strong> paste an HTTPS Cloudinary image URL. Until then, customers see the built-in category illustration.</li>
            <li><strong>Dealer prices:</strong> initial prices are 20% below retail. Change a product’s rupee price here; it must stay below the customer price. Dealer orders require 5 units of each item.</li>
            <li><strong>Recent orders:</strong> review payment-verified orders and advance supported statuses. Customer notifications are attempted after status changes.</li>
          </ul>
          <p>
            All changes are saved through authenticated Vercel server functions. Admin status is assigned manually in Firebase; there is no public admin signup.
          </p>
        </details>
        {actionMessage && (
          <p className="success-message" role="status">
            {actionMessage}
          </p>
        )}
        {actionError && (
          <p className="form-error" role="alert">
            {actionError}
          </p>
        )}

        <section className="admin-section" aria-labelledby="dealer-queue-title">
          <div className="section-heading">
            <h2 id="dealer-queue-title">Dealer applications</h2>
            <span className="catalog-count">{pendingDealers.length} pending</span>
          </div>
          {dealersLoading ? (
            <div className="empty-state" role="status">
              Loading dealer applications…
            </div>
          ) : dealersError ? (
            <p className="form-error" role="alert">{dealersError}</p>
          ) : pendingDealers.length === 0 ? (
            <div className="empty-state" role="status">
              No dealer applications are waiting for review.
            </div>
          ) : (
            <div className="admin-list">
              {pendingDealers.map((dealer) => (
                <article className="admin-card" key={dealer.uid}>
                  <div>
                    <h3>{dealer.displayName}</h3>
                    <p>{dealer.email}</p>
                  </div>
                  <div className="admin-actions">
                    <button
                      className="admin-action"
                      type="button"
                      disabled={pendingAction === `${dealer.uid}:approve`}
                      onClick={() =>
                        runAdminAction(
                          `${dealer.uid}:approve`,
                          "/api/admin/review-dealer",
                          { uid: dealer.uid, decision: "approve" },
                          `Approved ${dealer.displayName}.`,
                        )
                      }
                    >
                      Approve
                    </button>
                    <button
                      className="admin-action admin-action-danger"
                      type="button"
                      disabled={pendingAction === `${dealer.uid}:reject`}
                      onClick={() =>
                        runAdminAction(
                          `${dealer.uid}:reject`,
                          "/api/admin/review-dealer",
                          { uid: dealer.uid, decision: "reject" },
                          `Rejected ${dealer.displayName}.`,
                        )
                      }
                    >
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-section" aria-labelledby="admin-services-title">
          <div className="section-heading">
            <h2 id="admin-services-title">Service desk</h2>
            <span className="catalog-count">Latest 100</span>
          </div>
          {servicesLoading ? (
            <div className="empty-state" role="status">
              Loading service requests…
            </div>
          ) : servicesError ? (
            <p className="form-error" role="alert">{servicesError}</p>
          ) : serviceBookings.length === 0 ? (
            <div className="empty-state" role="status">
              No service requests yet.
            </div>
          ) : (
            <div className="admin-list">
              {serviceBookings.map((booking) => (
                <article className="admin-card service-admin-card" key={booking.bookingId}>
                  <div className="service-admin-details">
                    <h3>{booking.serviceType} · {booking.customerName}</h3>
                    <p>{booking.customerEmail} · {booking.phone}</p>
                    <p>{booking.address}</p>
                    {booking.location && (
                      <p>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${booking.location.latitude}&mlon=${booking.location.longitude}#map=16/${booking.location.latitude}/${booking.location.longitude}`}
                          rel="noreferrer"
                          target="_blank"
                        >
                          Open map pin
                        </a>
                      </p>
                    )}
                    <p>Preferred date: {booking.preferredDate}</p>
                    {booking.notes && <p>Notes: {booking.notes}</p>}
                    <p>Booking ID: {booking.bookingId}</p>
                  </div>
                  <div className="admin-actions">
                    <span className="order-status">{booking.status}</span>
                    {getNextServiceStatuses(booking.status).map((status) => (
                      <button
                        className={`admin-action${status === "Cancelled" ? " admin-action-danger" : ""}`}
                        key={status}
                        type="button"
                        disabled={pendingAction === `${booking.bookingId}:${status}`}
                        onClick={() =>
                          runAdminAction(
                            `${booking.bookingId}:${status}`,
                            "/api/admin/update-service-booking",
                            { bookingId: booking.bookingId, status },
                            `Service booking ${booking.bookingId} marked ${status}.`,
                          )
                        }
                      >
                        Mark {status}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-section" aria-labelledby="admin-images-title">
          <details className="product-image-management">
            <summary id="admin-images-title">Manage product image URLs</summary>
            <p className="admin-intro">
              Real photos need an HTTPS Cloudinary URL. Until you add one, customers see the built-in category illustration. Changes appear in the catalog automatically.
            </p>
            <div className="admin-list">
              {products.map((product) => (
                <ProductImageEditor
                  key={product.id}
                  product={product}
                  isPending={pendingAction === `${product.id}:image`}
                  error={
                    actionErrorId === `${product.id}:image` ? actionError : ""
                  }
                  onSave={async (imageUrl) => {
                    const result = await runAdminAction(
                      `${product.id}:image`,
                      "/api/admin/update-product-image",
                      { productId: product.id, imageUrl },
                      imageUrl
                        ? `Image URL saved for ${product.name}.`
                        : `Image removed for ${product.name}.`,
                    );
                    if (result) {
                      onProductImageUpdated(result);
                    }
                    return result;
                  }}
                />
              ))}
            </div>
          </details>
        </section>

        <section className="admin-section" aria-labelledby="admin-wholesale-title">
          <details className="product-image-management">
            <summary id="admin-wholesale-title">Manage dealer wholesale prices</summary>
            <p className="admin-intro">
              The suggested dealer price is 20% below retail. Set a different whole-rupee price for each product, always below retail. The server recalculates totals from Firestore. Approved dealers must order at least 5 units of each item.
            </p>
            <div className="admin-list">
              {products.map((product) => (
                <WholesalePriceEditor
                  key={product.id}
                  product={product}
                  priceData={wholesalePrices[product.id]}
                  isPending={pendingAction === `${product.id}:wholesale`}
                  onSave={(price) =>
                    runAdminAction(
                      `${product.id}:wholesale`,
                      "/api/admin/update-wholesale-price",
                      { productId: product.id, price },
                      `Wholesale price saved for ${product.name}.`,
                    )
                  }
                />
              ))}
            </div>
          </details>
        </section>

        <section className="admin-section" aria-labelledby="admin-orders-title">
          <div className="section-heading">
            <h2 id="admin-orders-title">Recent orders</h2>
            <span className="catalog-count">Latest 100</span>
          </div>
          {ordersLoading ? (
            <div className="empty-state" role="status">
              Loading orders…
            </div>
          ) : ordersError ? (
            <p className="form-error" role="alert">{ordersError}</p>
          ) : orders.length === 0 ? (
            <div className="empty-state" role="status">
              No placed orders yet.
            </div>
          ) : (
            <div className="order-list">
              {orders.map((order) => (
                <article className="order-card" key={order.orderId}>
                  <div className="order-card-heading">
                    <div>
                      <p className="product-category">Order ID</p>
                      <h3>{order.orderId}</h3>
                    </div>
                    <span
                      className={`order-status order-status-${String(order.status).toLowerCase()}`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="order-date">
                    {order.customerName} · {formatOrderDate(order.createdAt)}
                  </p>
                  <DeliveryAddressDetails
                    deliveryAddress={order.deliveryAddress}
                  />
                  <ul className="order-items">
                    {(Array.isArray(order.items) ? order.items : []).map((item) => (
                      <li key={item.productId}>
                        {item.name} × {item.quantity}
                      </li>
                    ))}
                  </ul>
                  <div className="admin-order-footer">
                    <strong>{formatOrderTotal(order.totalPaise)}</strong>
                    <div className="admin-actions">
                      {getNextOrderStatuses(order.status).map((status) => (
                        <button
                          className={`admin-action${status === "Cancelled" ? " admin-action-danger" : ""}`}
                          key={status}
                          type="button"
                          disabled={pendingAction === `${order.orderId}:${status}`}
                          onClick={() =>
                            runAdminAction(
                              `${order.orderId}:${status}`,
                              "/api/admin/update-order-status",
                              { orderId: order.orderId, status },
                              `Order ${order.orderId} marked ${status}.`,
                            )
                          }
                        >
                          Mark {status}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

function ProductDetailPage({
  cartItemCount,
  cartItems,
  products,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  onAddToCart,
}) {
  const { productId } = useParams();
  const product = products.find((item) => item.id === productId);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const unitPrice = product
    ? getProductUnitPrice(product, userProfile, wholesalePrices)
    : null;

  useEffect(() => {
    if (!isZoomOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsZoomOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isZoomOpen]);

  if (!product) {
    return (
      <main className="page-shell">
        <SiteHeader cartItemCount={cartItemCount} />
        <section className="empty-state product-not-found" role="status">
          <h1>Product not found</h1>
          <p>It may have been removed from the catalog.</p>
          <Link className="primary-button" to="/catalog">
            Back to shop
          </Link>
        </section>
      </main>
    );
  }

  const quantity = cartItems[product.id] || 0;

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <Link className="back-link" to="/catalog">
        <span aria-hidden="true">←</span> Back to shop
      </Link>
      <section className="product-detail" aria-labelledby="product-title">
        <button
          className="zoom-trigger"
          type="button"
          aria-label={`Zoom image of ${product.name}`}
          onClick={() => setIsZoomOpen(true)}
        >
          <ProductArt product={product} decorative className="detail-art" />
          <span className="zoom-hint">Tap image to zoom</span>
        </button>
        <div className="product-detail-info">
          <p className="eyebrow">{product.category}</p>
          <h1 id="product-title">{product.name}</h1>
          <ProductPrice
            product={product}
            unitPrice={unitPrice}
            isApprovedDealer={
              userProfile?.role === "dealer" &&
              userProfile.status === "approved"
            }
            isLoading={wholesalePricesLoading}
            detail
          />
          <p className="detail-description">{product.description}</p>
          <button
            className="primary-button detail-add-button"
            type="button"
            aria-label={`Add ${product.name} to cart`}
            onClick={() => onAddToCart(product.id)}
          >
            {quantity > 0 ? `Add another (${quantity} in cart)` : "Add to cart"}
          </button>
        </div>
      </section>
      {isZoomOpen && (
        <div
          className="zoom-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsZoomOpen(false);
            }
          }}
        >
          <section
            className="zoom-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="zoom-title"
          >
            <button
              className="zoom-close"
              type="button"
              aria-label="Close image zoom"
              onClick={() => setIsZoomOpen(false)}
            >
              ×
            </button>
            <ProductArt product={product} decorative className="zoom-art" />
            <h2 id="zoom-title">{product.name}</h2>
          </section>
        </div>
      )}
    </main>
  );
}

let razorpayScriptPromise;

function loadRazorpayCheckout() {
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve();
      } else {
        razorpayScriptPromise = null;
        reject(new Error("Razorpay Checkout could not be initialized."));
      }
    };
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error("Could not load Razorpay Checkout. Check your connection."));
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

function CartPage({
  cartItemCount,
  cartItems,
  products,
  userProfile,
  wholesalePrices,
  wholesalePricesLoading,
  wholesalePricesError,
  onChangeQuantity,
  onRemove,
  onOrderPlaced,
  authUser,
  authLoading,
  authError,
}) {
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [placedOrderId, setPlacedOrderId] = useState("");
  const [notificationWarning, setNotificationWarning] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState(() => ({
    name: userProfile?.displayName || "",
    phone: /^\d{10}$/.test(userProfile?.phone || "")
      ? userProfile.phone
      : "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    location: null,
  }));
  const items = products.filter((product) => cartItems[product.id] > 0);
  const isApprovedDealer =
    userProfile?.role === "dealer" && userProfile.status === "approved";
  const minimumQuantity = isApprovedDealer ? 5 : 1;
  const hasValidPrices = items.every(
    (product) => getProductUnitPrice(product, userProfile, wholesalePrices) !== null,
  );
  const subtotal = items.reduce(
    (total, product) =>
      total +
      (getProductUnitPrice(product, userProfile, wholesalePrices) || 0) *
        cartItems[product.id],
    0,
  );
  const canCheckout =
    (userProfile?.role === "customer" && userProfile.status === "active") ||
    isApprovedDealer;

  const updateDeliveryAddress = (event) => {
    setDeliveryAddress((currentAddress) => ({
      ...currentAddress,
      [event.target.name]: event.target.value,
    }));
  };

  const startCheckout = async () => {
    if (
      !authUser ||
      !canCheckout ||
      items.length === 0 ||
      !isValidDeliveryAddress(deliveryAddress)
    ) {
      return;
    }

    setIsCheckingOut(true);
    setCheckoutError("");
    try {
      const token = await authUser.getIdToken();
      const order = await postApiRequest(
        "/api/checkout/create-order",
        token,
        {
          items: items.map((product) => ({
            productId: product.id,
            quantity: cartItems[product.id],
          })),
          deliveryAddress,
        },
      );

      const verifyPayment = async (result) => {
        try {
          const paymentResponse = getRazorpayPaymentResponse(result);

          const verifiedOrder = await postApiRequest(
            "/api/checkout/verify-payment",
            token,
            {
              orderId: order.orderId,
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            },
          );
          setPlacedOrderId(verifiedOrder.orderId);
          setNotificationWarning(verifiedOrder.notificationWarning || "");
          onOrderPlaced();
        } catch (error) {
          setCheckoutError(
            getRazorpayErrorMessage(error, "Payment verification failed."),
          );
        } finally {
          setIsCheckingOut(false);
        }
      };

      const checkoutOptions = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "PureFlow",
        description: "Water purifier products",
        order_id: order.razorpayOrderId,
        prefill: {
          name: deliveryAddress.name,
          email: userProfile.email,
          contact: deliveryAddress.phone,
        },
        theme: { color: "#15803d" },
      };

      if (Capacitor.getPlatform() === "android") {
        const { Checkout } = await import("capacitor-razorpay");
        const paymentResult = await Checkout.open({
          ...checkoutOptions,
          amount: String(order.amount),
        });
        await verifyPayment(paymentResult);
        return;
      }

      await loadRazorpayCheckout();
      const checkout = new window.Razorpay({
        ...checkoutOptions,
        handler: verifyPayment,
        modal: {
          ondismiss: () => setIsCheckingOut(false),
        },
      });

      checkout.on("payment.failed", (paymentResponse) => {
        setCheckoutError(
          paymentResponse.error?.description || "Payment was not completed.",
        );
        setIsCheckingOut(false);
      });
      checkout.open();
    } catch (error) {
      setCheckoutError(
        getRazorpayErrorMessage(error, "Checkout could not be started."),
      );
      setIsCheckingOut(false);
    }
  };

  return (
    <main className="page-shell">
      <SiteHeader cartItemCount={cartItemCount} />
      <section className="cart" aria-labelledby="cart-title">
        <p className="eyebrow">Your selection</p>
        <h1 id="cart-title">Shopping cart</h1>
        {placedOrderId && (
          <div className="order-success" role="status">
            <h2>Payment verified</h2>
            <p>
              Your order ID is <code>{placedOrderId}</code>.
            </p>
            {notificationWarning && (
              <p className="pending-message" role="status">
                {notificationWarning}
              </p>
            )}
          </div>
        )}
        {items.length === 0 ? (
          <div className="empty-state cart-empty" role="status">
            <h2>Your cart is empty</h2>
            <p>Add a product from Shop and it will appear here.</p>
            <Link className="primary-button" to="/catalog">
              Browse products
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-list">
              {items.map((product) => {
                const quantity = cartItems[product.id];
                const unitPrice = getProductUnitPrice(
                  product,
                  userProfile,
                  wholesalePrices,
                );

                return (
                  <article className="cart-line" key={product.id}>
                    <ProductArt
                      product={product}
                      decorative
                      className="cart-product-art"
                    />
                    <div className="cart-line-content">
                      <p className="product-category">{product.category}</p>
                      <h2>{product.name}</h2>
                      <ProductPrice
                        product={product}
                        unitPrice={unitPrice}
                        isApprovedDealer={isApprovedDealer}
                        isLoading={wholesalePricesLoading}
                      />
                      {isApprovedDealer && (
                      <p className="cart-line-price">
                        Minimum {minimumQuantity} units per product.
                      </p>
                      )}
                      <div className="cart-line-actions">
                        <div className="quantity-control" aria-label={`Quantity for ${product.name}`}>
                          <button
                            type="button"
                            aria-label={`Decrease ${product.name} quantity`}
                            disabled={quantity <= minimumQuantity}
                            onClick={() =>
                              onChangeQuantity(
                                product.id,
                                Math.max(minimumQuantity, quantity - 1),
                              )
                            }
                          >
                            −
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${product.name} quantity`}
                            onClick={() =>
                              onChangeQuantity(product.id, quantity + 1)
                            }
                          >
                            +
                          </button>
                        </div>
                        <button
                          className="remove-button"
                          type="button"
                          onClick={() => onRemove(product.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="cart-line-total">
                      {unitPrice === null
                        ? "Price unavailable"
                        : formatPrice(unitPrice * quantity)}
                    </p>
                  </article>
                );
              })}
            </div>
            <aside className="cart-summary" aria-label="Order summary">
              <div className="cart-total-row">
                <span>Subtotal</span>
                <strong>{hasValidPrices ? formatPrice(subtotal) : "Unavailable"}</strong>
              </div>
              {isApprovedDealer && !hasValidPrices && (
                <p className="pending-message" role="status">
                  {wholesalePricesLoading
                    ? "Loading wholesale prices…"
                    : wholesalePricesError ||
                      "Wholesale prices are not available for every product in this cart."}
                </p>
              )}
              <p>Shipping and any applicable charges are calculated at checkout.</p>
              {hasValidPrices && subtotal > 100000 && (
                <p className="pending-message" role="status">
                  For orders above ₹1,00,000, UPI may be unavailable. Choose
                  Netbanking or Card in Razorpay.
                </p>
              )}
              <p className="checkout-note">
                Razorpay test mode only. No live payment keys are accepted.
              </p>
              <div className="auth-form checkout-address">
                <h2>Delivery details</h2>
                <label>
                  Full name
                  <input
                    autoComplete="name"
                    maxLength={100}
                    name="name"
                    onChange={updateDeliveryAddress}
                    required
                    value={deliveryAddress.name}
                  />
                </label>
                <label>
                  10-digit phone
                  <input
                    autoComplete="tel"
                    inputMode="numeric"
                    maxLength={10}
                    minLength={10}
                    name="phone"
                    onChange={updateDeliveryAddress}
                    pattern="[0-9]{10}"
                    required
                    type="tel"
                    value={deliveryAddress.phone}
                  />
                </label>
                <label>
                  Address
                  <textarea
                    autoComplete="street-address"
                    maxLength={500}
                    minLength={5}
                    name="address"
                    onChange={updateDeliveryAddress}
                    required
                    rows={3}
                    value={deliveryAddress.address}
                  />
                </label>
                <label>
                  City
                  <input
                    autoComplete="address-level2"
                    maxLength={100}
                    minLength={2}
                    name="city"
                    onChange={updateDeliveryAddress}
                    required
                    value={deliveryAddress.city}
                  />
                </label>
                <label>
                  State
                  <input
                    autoComplete="address-level1"
                    maxLength={100}
                    minLength={2}
                    name="state"
                    onChange={updateDeliveryAddress}
                    required
                    value={deliveryAddress.state}
                  />
                </label>
                <label>
                  6-digit PIN
                  <input
                    autoComplete="postal-code"
                    inputMode="numeric"
                    maxLength={6}
                    minLength={6}
                    name="pinCode"
                    onChange={updateDeliveryAddress}
                    pattern="[0-9]{6}"
                    required
                    value={deliveryAddress.pinCode}
                  />
                </label>
                <React.Suspense
                  fallback={
                    <div className="empty-state" role="status">
                      Loading map…
                    </div>
                  }
                >
                  <ServiceLocationMap
                    help="Optional: tap the OpenStreetMap to add a delivery pin."
                    label="Optional delivery map pin"
                    location={deliveryAddress.location}
                    mapLabel="Choose delivery location"
                    onPick={(location) =>
                      setDeliveryAddress((currentAddress) => ({
                        ...currentAddress,
                        location,
                      }))
                    }
                  />
                </React.Suspense>
              </div>
              {checkoutError && (
                <p className="form-error" role="alert">
                  {checkoutError}
                </p>
              )}
              {authError && (
                <p className="form-error" role="alert">
                  {authError}
                </p>
              )}
              {!authUser && (
                <p className="checkout-login">
                  <Link to="/account">Log in or create an account</Link> to
                  continue.
                </p>
              )}
              {authUser &&
                userProfile?.role === "dealer" &&
                userProfile.status === "pending" && (
                  <p className="pending-message">
                    Dealer checkout is available after admin approval.
                  </p>
                )}
              <button
                className="primary-button checkout-button"
                type="button"
                disabled={
                  !canCheckout ||
                  !hasValidPrices ||
                  !isValidDeliveryAddress(deliveryAddress) ||
                  (isApprovedDealer &&
                    items.some((product) => cartItems[product.id] < minimumQuantity)) ||
                  authLoading ||
                  isCheckingOut
                }
                onClick={startCheckout}
              >
                {isCheckingOut ? "Opening secure checkout…" : "Pay securely"}
              </button>
            </aside>
          </>
        )}
      </section>
    </main>
  );
}

function BottomNav({ cartItemCount }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <NavLink className="nav-item" to="/" end>
        <span aria-hidden="true">⌂</span>
        <span>Home</span>
      </NavLink>
      <NavLink className="nav-item" to="/catalog">
        <span aria-hidden="true">▦</span>
        <span>Shop</span>
      </NavLink>
      <NavLink className="nav-item" to="/cart">
        <span className="nav-icon-wrap">
          <span aria-hidden="true">□</span>
          {cartItemCount > 0 && (
            <span
              className="nav-count"
              aria-label={`${cartItemCount} cart item${cartItemCount === 1 ? "" : "s"}`}
            >
              {cartItemCount}
            </span>
          )}
        </span>
        <span>Cart</span>
      </NavLink>
      <NavLink className="nav-item" to="/account">
        <span aria-hidden="true">○</span>
        <span>Account</span>
      </NavLink>
    </nav>
  );
}

export default function App() {
  const [storedCart] = useState(readStoredCart);
  const [cartItems, setCartItems] = useState(storedCart.items);
  const [cartNotice, setCartNotice] = useState(storedCart.notice);
  const [catalogProducts, setCatalogProducts] = useState(products);
  const [catalogNotice, setCatalogNotice] = useState(
    "Demo catalog: names and prices are examples, not a live offer.",
  );
  const [authUser, setAuthUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(firebaseConfigured);
  const [authError, setAuthError] = useState("");
  const [wholesalePrices, setWholesalePrices] = useState({});
  const [wholesalePricesLoading, setWholesalePricesLoading] = useState(false);
  const [wholesalePricesError, setWholesalePricesError] = useState("");
  const profileRequestId = useRef(0);

  useEffect(() => {
    if (!db) {
      return undefined;
    }

    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        const firestoreProducts = new Map(
          snapshot.docs.map((productDocument) => [
            productDocument.id,
            productDocument.data(),
          ]),
        );
        const nextProducts = products.flatMap((localProduct) => {
          const firestoreProduct = firestoreProducts.get(localProduct.id);
          if (!firestoreProduct) {
            return [localProduct];
          }
          if (firestoreProduct.active === false) {
            return [];
          }
          return [{ ...localProduct, ...firestoreProduct, id: localProduct.id }];
        });

        setCatalogProducts(nextProducts);
        setCatalogNotice(
          snapshot.empty
            ? "Firestore has no products yet; showing the demo catalog."
            : "",
        );
      },
      (error) => {
        console.error("Could not listen to the live product catalog.", error);
        setCatalogProducts(products);
        setCatalogNotice(
          "The live catalog could not be loaded; showing demo products instead.",
        );
      },
    );
  }, []);

  useEffect(() => {
    if (
      !db ||
      !(
        (userProfile?.role === "dealer" && userProfile.status === "approved") ||
        userProfile?.role === "admin"
      )
    ) {
      setWholesalePrices({});
      setWholesalePricesLoading(false);
      setWholesalePricesError("");
      return undefined;
    }

    setWholesalePricesLoading(true);
    setWholesalePricesError("");
    return onSnapshot(
      collection(db, "wholesalePrices"),
      (snapshot) => {
        setWholesalePrices(
          Object.fromEntries(
            snapshot.docs.map((priceDocument) => [
              priceDocument.id,
              priceDocument.data(),
            ]),
          ),
        );
        setWholesalePricesLoading(false);
      },
      (error) => {
        console.error("Could not listen to wholesale prices.", error);
        setWholesalePrices({});
        setWholesalePricesError(
          "Wholesale prices could not be loaded. Check Firestore access.",
        );
        setWholesalePricesLoading(false);
      },
    );
  }, [userProfile]);

  useEffect(() => {
    const activeProductIds = new Set(catalogProducts.map((product) => product.id));
    setCartItems((currentItems) => {
      const nextItems = Object.fromEntries(
        Object.entries(currentItems).filter(([productId]) =>
          activeProductIds.has(productId),
        ),
      );
      return Object.keys(nextItems).length === Object.keys(currentItems).length
        ? currentItems
        : nextItems;
    });
  }, [catalogProducts]);

  useEffect(() => {
    if (userProfile?.role !== "dealer" || userProfile.status !== "approved") {
      return;
    }

    setCartItems((currentItems) => {
      let changed = false;
      const nextItems = { ...currentItems };
      Object.entries(nextItems).forEach(([productId, quantity]) => {
        if (quantity < 5) {
          nextItems[productId] = 5;
          changed = true;
        }
      });
      return changed ? nextItems : currentItems;
    });
  }, [userProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (error) {
      console.error("Could not save the cart.", error);
      setCartNotice("Cart changes could not be saved in this browser.");
    }
  }, [cartItems]);

  useEffect(() => {
    if (!firebaseConfigured || !auth || !db) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    let unsubscribeProfile = () => {};
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      const requestId = ++profileRequestId.current;
      unsubscribeProfile();
      if (!active) {
        return;
      }

      setAuthUser(currentUser);
      setAuthError("");
      if (!currentUser) {
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      unsubscribeProfile = onSnapshot(
        doc(db, "users", currentUser.uid),
        (profileSnapshot) => {
          if (!active || requestId !== profileRequestId.current) {
            return;
          }
          if (!profileSnapshot.exists()) {
            setUserProfile(null);
            setAuthError(
              "The signed-in account has no readable Firestore profile. Check Firestore setup and rules.",
            );
          } else {
            setUserProfile(profileSnapshot.data());
            setAuthError("");
          }
          setAuthLoading(false);
        },
        (error) => {
          console.error("Could not listen to the signed-in user's profile.", error);
          if (active && requestId === profileRequestId.current) {
            setUserProfile(null);
            setAuthError(
              "The signed-in account has no readable Firestore profile. Check Firestore setup and rules.",
            );
            setAuthLoading(false);
          }
        },
      );
    });

    return () => {
      active = false;
      profileRequestId.current += 1;
      unsubscribeProfile();
      unsubscribeAuth();
    };
  }, []);

  const signIn = async ({ email, password }) => {
    if (!auth) {
      throw new Error("Firebase Authentication is not configured.");
    }

    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUp = async ({ displayName, email, password, role }) => {
    if (!auth || !db) {
      throw new Error("Firebase Authentication and Firestore are not configured.");
    }

    const normalizedName = displayName.trim();
    if (!normalizedName || normalizedName.length > 80) {
      throw new Error("Enter a name between 1 and 80 characters.");
    }
    if (role !== "customer" && role !== "dealer") {
      throw new Error("Choose Customer or Dealer account type.");
    }

    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
    const profileReference = doc(db, "users", credential.user.uid);

    try {
      await setDoc(profileReference, {
        uid: credential.user.uid,
        email: credential.user.email || email.trim(),
        displayName: normalizedName,
        role,
        status: role === "customer" ? "active" : "pending",
        createdAt: serverTimestamp(),
      });

      const profileSnapshot = await getDoc(profileReference);
      if (!profileSnapshot.exists()) {
        throw new Error("The new user profile was not found after saving.");
      }

      setAuthUser(credential.user);
      setUserProfile(profileSnapshot.data());
      setAuthError("");
    } catch (error) {
      console.error("Could not create the new user's Firestore profile.", error);
      throw new Error(
        "Your Firebase account was created, but its user profile could not be saved. Check Firestore setup and rules.",
      );
    }
  };

  const signOutUser = async () => {
    if (!auth) {
      throw new Error("Firebase Authentication is not configured.");
    }

    await signOut(auth);
  };

  const updateProfileName = async (displayName, phone) => {
    if (!authUser || !db) {
      throw new Error("Sign in before updating your profile.");
    }

    const normalizedName = displayName.trim();
    if (!normalizedName || normalizedName.length > 80) {
      throw new Error("Enter a name between 1 and 80 characters.");
    }

    const normalizedPhone = phone.trim();
    const phoneDigits = normalizedPhone.replace(/\D/g, "");
    if (
      normalizedPhone &&
      (!/^\+?[0-9\s()-]{8,20}$/.test(normalizedPhone) ||
        phoneDigits.length < 8 ||
        phoneDigits.length > 15)
    ) {
      throw new Error("Enter a valid phone number, including its country code.");
    }

    await updateDoc(doc(db, "users", authUser.uid), {
      displayName: normalizedName,
      phone: normalizedPhone,
    });
  };

  const addToCart = (productId) => {
    const minimumQuantity =
      userProfile?.role === "dealer" && userProfile.status === "approved" ? 5 : 1;
    setCartItems((currentItems) => {
      const currentQuantity = currentItems[productId] || 0;
      return {
        ...currentItems,
        [productId]:
          currentQuantity === 0
            ? minimumQuantity
            : Math.max(currentQuantity + 1, minimumQuantity),
      };
    });
  };

  const changeCartQuantity = (productId, quantity) => {
    setCartItems((currentItems) => {
      if (quantity <= 0) {
        const nextItems = { ...currentItems };
        delete nextItems[productId];
        return nextItems;
      }

      return { ...currentItems, [productId]: quantity };
    });
  };

  const removeFromCart = (productId) => {
    setCartItems((currentItems) => {
      const nextItems = { ...currentItems };
      delete nextItems[productId];
      return nextItems;
    });
  };

  const clearCartAfterOrder = () => {
    setCartItems({});
  };

  const updateProductImage = ({ productId, imageUrl }) => {
    setCatalogProducts((currentProducts) =>
      currentProducts.map((product) =>
        product.id === productId ? { ...product, imageUrl } : product,
      ),
    );
  };

  const cartItemCount = Object.values(cartItems).reduce(
    (total, quantity) => total + quantity,
    0,
  );

  return (
    <>
      {cartNotice && (
        <div className="cart-warning" role="alert">
          <span>{cartNotice}</span>
          <button type="button" onClick={() => setCartNotice(null)}>
            Dismiss
          </button>
        </div>
      )}
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              cartItemCount={cartItemCount}
              cartItems={cartItems}
              products={catalogProducts}
              userProfile={userProfile}
              wholesalePrices={wholesalePrices}
              wholesalePricesLoading={wholesalePricesLoading}
              onAddToCart={addToCart}
            />
          }
        />
        <Route
          path="/catalog"
          element={
            <CatalogPage
              cartItemCount={cartItemCount}
              cartItems={cartItems}
              products={catalogProducts}
              userProfile={userProfile}
              wholesalePrices={wholesalePrices}
              wholesalePricesLoading={wholesalePricesLoading}
              catalogNotice={catalogNotice}
              onAddToCart={addToCart}
            />
          }
        />
        <Route
          path="/cart"
          element={
            <CartPage
              cartItemCount={cartItemCount}
              cartItems={cartItems}
              products={catalogProducts}
              wholesalePrices={wholesalePrices}
              wholesalePricesLoading={wholesalePricesLoading}
              wholesalePricesError={wholesalePricesError}
              onChangeQuantity={changeCartQuantity}
              onRemove={removeFromCart}
              onOrderPlaced={clearCartAfterOrder}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
              authError={authError}
            />
          }
        />
        <Route
          path="/products/:productId"
          element={
            <ProductDetailPage
              cartItemCount={cartItemCount}
              cartItems={cartItems}
              products={catalogProducts}
              userProfile={userProfile}
              wholesalePrices={wholesalePrices}
              wholesalePricesLoading={wholesalePricesLoading}
              onAddToCart={addToCart}
            />
          }
        />
        <Route
          path="/orders"
          element={
            <OrdersPage
              cartItemCount={cartItemCount}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
              authError={authError}
            />
          }
        />
        <Route
          path="/service"
          element={
            <ServicePage
              cartItemCount={cartItemCount}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
            />
          }
        />
        <Route
          path="/admin"
          element={
            <AdminPage
              cartItemCount={cartItemCount}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
              products={catalogProducts}
              wholesalePrices={wholesalePrices}
              onProductImageUpdated={updateProductImage}
            />
          }
        />
        <Route
          path="/account"
          element={
            <AccountPage
              cartItemCount={cartItemCount}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
              authError={authError}
              onSignIn={signIn}
              onSignUp={signUp}
              onSignOut={signOutUser}
              onUpdateProfile={updateProfileName}
            />
          }
        />
        <Route
          path="*"
          element={
            <AccountPage
              cartItemCount={cartItemCount}
              authUser={authUser}
              userProfile={userProfile}
              authLoading={authLoading}
              authError={authError}
              onSignIn={signIn}
              onSignUp={signUp}
              onSignOut={signOutUser}
              onUpdateProfile={updateProfileName}
            />
          }
        />
      </Routes>
      <BottomNav cartItemCount={cartItemCount} />
    </>
  );
}
