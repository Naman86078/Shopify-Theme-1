const lockScroll = (() => {
  let originalBodyOverflow = "";
  let originalBodyPaddingRight = "";

  function lock() {
    originalBodyOverflow = document.body.style.overflow;
    originalBodyPaddingRight = document.body.style.paddingRight;

    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.paddingRight = `${scrollbarWidth}px`;
    document.body.style.overflow = "hidden";
  }

  function unlock() {
    document.body.style.overflow = originalBodyOverflow;
    document.body.style.paddingRight = originalBodyPaddingRight;
  }

  return {
    lock,
    unlock,
  };
})();

class MobileNav extends HTMLElement {
  constructor() {
    super();
    this.toggleButton = null;
    this.mobileNavigationPanel = null;
    this.mobileNavigationOverlay = null;

    this.bindEvents();
  }

  bindEvents() {
    this.toggleMenu = this.toggleMenu.bind(this);
    this.closeMobileNavigationPanel =
      this.closeMobileNavigationPanel.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
  }
  connectedCallback() {
    this.toggleButton = this.querySelector(".mobile-navigation__toggle");
    this.mobileNavigationPanel = this.querySelector(".mobile-navigation");
    this.mobileNavigationOverlay = this.querySelector(
      ".mobile-navigation__overlay",
    );

    this.toggleButton.addEventListener("click", this.toggleMenu);
    this.mobileNavigationOverlay.addEventListener(
      "click",
      this.closeMobileNavigationPanel,
    );
    document.addEventListener("keydown", this.onKeydown);
  }

  toggleMenu() {
    this.mobileNavigationPanel.classList.toggle("is-open");
    this.mobileNavigationOverlay.classList.toggle("is-open");
    const isOpen = this.mobileNavigationPanel.classList.contains("is-open");
    this.toggleButton.setAttribute("aria-expanded", isOpen);

    if (isOpen) {
      lockScroll.lock();
    } else {
      lockScroll.unlock();
    }
  }

  closeMobileNavigationPanel() {
    this.mobileNavigationPanel.classList.remove("is-open");
    this.mobileNavigationOverlay.classList.remove("is-open");
    this.toggleButton.setAttribute("aria-expanded", false);
    lockScroll.unlock();
  }

  onKeydown(e) {
    if (
      e.key.toUpperCase() !== "ESCAPE" ||
      !this.mobileNavigationPanel.classList.contains("is-open")
    )
      return;

    this.closeMobileNavigationPanel();
  }

  disconnectedCallback() {
    this.toggleButton.removeEventListener("click", this.toggleMenu);
    this.mobileNavigationOverlay.removeEventListener(
      "click",
      this.closeMobileNavigationPanel,
    );
    document.removeEventListener("keydown", this.onKeydown);
    console.log("Disconnected");
  }
}

customElements.define("mobile-nav", MobileNav);

class CartDrawer extends HTMLElement {
  constructor() {
    super();
    this.onDocumentClick = this.onDocumentClick.bind(this);
    this.onFormSubmit = this.onFormSubmit.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
  }

  connectedCallback() {
    document.addEventListener("click", this.onDocumentClick);
    document.addEventListener("submit", this.onFormSubmit);
    document.addEventListener("keydown", this.onKeyDown);
  }

  disconnectedCallback() {
    document.removeEventListener("click", this.onDocumentClick);
    document.removeEventListener("submit", this.onFormSubmit);
    document.removeEventListener("keydown", this.onKeyDown);
  }

  open() {
    this.classList.add("is-open");
    this.setAttribute("aria-hidden", "false");
    lockScroll.lock();
  }

  close() {
    this.classList.remove("is-open");
    this.setAttribute("aria-hidden", "true");
    lockScroll.unlock();
  }

  onKeyDown(e) {
    if (e.key === "Escape" && this.classList.contains("is-open")) {
      this.close();
    }
  }

  onDocumentClick(e) {
    const cartLink = e.target.closest(".header__icon--cart");
    if (cartLink) {
      e.preventDefault();
      this.open();
      return;
    }

    if (e.target.closest("[data-cart-close]") && this.contains(e.target)) {
      this.close();
      return;
    }

    const qtyBtn = e.target.closest("[data-cart-qty]");
    if (qtyBtn && this.contains(qtyBtn)) {
      const key = qtyBtn.dataset.cartKey;
      const quantity = Number(qtyBtn.dataset.cartQty);
      this.updateItem(key, quantity);
    }
  }

  async onFormSubmit(e) {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (!form.action.includes("/cart/add")) return;

    e.preventDefault();
    const formData = new FormData(form);

    try {
      const res = await fetch("/cart/add.js", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
      });
      if (!res.ok) throw new Error("Add to cart failed");
      await this.refresh();
      this.open();
    } catch (err) {
      console.error(err);
      form.submit();
    }
  }

  async updateItem(id, quantity) {
    await fetch("/cart/change.js", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ id, quantity }),
    });
    await this.refresh();
  }

  async refresh() {
    const [sectionHtml, cartData] = await Promise.all([
      fetch("/?section_id=cart-drawer").then((r) => r.text()),
      fetch("/cart.js").then((r) => r.json()),
    ]);

    const doc = new DOMParser().parseFromString(sectionHtml, "text/html");
    const newInner = doc.querySelector(".gv-cart-drawer__inner");
    const currentInner = this.querySelector(".gv-cart-drawer__inner");
    if (newInner && currentInner) {
      currentInner.innerHTML = newInner.innerHTML;
    }

    const cartIcon = document.querySelector(".header__icon--cart");
    if (cartIcon) {
      let badge = cartIcon.querySelector(".header__cart-count");
      if (cartData.item_count > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "header__cart-count";
          cartIcon.appendChild(badge);
        }
        badge.textContent = cartData.item_count;
      } else if (badge) {
        badge.remove();
      }
    }
  }
}

customElements.define("cart-drawer", CartDrawer);
