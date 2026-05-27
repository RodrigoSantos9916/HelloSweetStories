const CONFIG = {
  // Troque pelo WhatsApp da loja com DDI + DDD + número. Exemplo: 5585999999999
  whatsappNumber: "5585994014398",

  // Cole aqui o link público CSV do Google Sheets.
  // Aceita também o link normal da planilha /edit?gid=0, desde que ela esteja pública ou publicada na web.
  googleSheetsCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vS3XZVZIUGu1ZzNGCm6rk-yjm-QNO_kjZbUk6qMYpA0p9F61gbiGBqLe1go9NdfgPlCZ9X63a05kUWF/pub?gid=1288393945&single=true&output=csv",

  // Backup local. Ele só será usado se o Google Sheets não estiver configurado ou falhar.
  jsonFallback: "produtos.json",
  storeName: "Hello Sweet"
};

const state = {
  products: [],
  filtered: [],
  cart: [],
  selectedProduct: null
};

const els = {
  productsGrid: document.getElementById("productsGrid"),
  statusMessage: document.getElementById("statusMessage"),
  categoryFilter: document.getElementById("categoryFilter"),
  sortFilter: document.getElementById("sortFilter"),
  searchInput: document.getElementById("searchInput"),
  productModal: document.getElementById("productModal"),
  modalContent: document.getElementById("modalContent"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  openCartBtn: document.getElementById("openCartBtn"),
  closeCartBtn: document.getElementById("closeCartBtn"),
  cartDrawer: document.getElementById("cartDrawer"),
  overlay: document.getElementById("overlay"),
  cartItems: document.getElementById("cartItems"),
  cartCount: document.getElementById("cartCount"),
  cartTotal: document.getElementById("cartTotal"),
  checkoutForm: document.getElementById("checkoutForm"),
  quickWhatsappBtn: document.getElementById("quickWhatsappBtn"),
  floatingWhatsappBtn: document.getElementById("floatingWhatsappBtn"),
  mobileMenuBtn: document.getElementById("mobileMenuBtn"),
  mobileNav: document.getElementById("mobileNav")
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  setupEvents();
  await loadProducts();
  setupWhatsAppButtons();
}

function setupEvents() {
  els.searchInput.addEventListener("input", applyFilters);
  els.categoryFilter.addEventListener("change", applyFilters);
  els.sortFilter.addEventListener("change", applyFilters);
  els.closeModalBtn.addEventListener("click", () => els.productModal.close());
  els.openCartBtn.addEventListener("click", openCart);
  els.closeCartBtn.addEventListener("click", closeCart);
  els.overlay.addEventListener("click", closeCart);
  els.checkoutForm.addEventListener("submit", sendCartToWhatsApp);

  if (els.mobileMenuBtn && els.mobileNav) {
    els.mobileMenuBtn.addEventListener("click", toggleMobileMenu);
    els.mobileNav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", closeMobileMenu);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMobileMenu();
    });
  }
}

function toggleMobileMenu() {
  const isOpen = els.mobileNav.classList.toggle("open");
  els.mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
}

function closeMobileMenu() {
  if (!els.mobileNav || !els.mobileMenuBtn) return;
  els.mobileNav.classList.remove("open");
  els.mobileMenuBtn.setAttribute("aria-expanded", "false");
}

function setupWhatsAppButtons() {
  const text = encodeURIComponent("Olá, vim pelo site da Hello Sweet e gostaria de ajuda com um pedido personalizado.");
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${text}`;

  els.quickWhatsappBtn.addEventListener("click", () => window.open(url, "_blank"));
  els.floatingWhatsappBtn.href = url;
}

async function loadProducts() {
  setStatus("Carregando produtos...");

  const googleSheetsUrl = buildGoogleSheetsCsvUrl(CONFIG.googleSheetsCsvUrl);

  if (googleSheetsUrl) {
    try {
      const rows = await fetchGoogleSheetRows(googleSheetsUrl);
      setProducts(rows);
      setStatus("Carregando...");
      return;
    } catch (error) {
      console.warn("Falha ao carregar produtos pelo Google Sheets. Tentando backup local.", error);
      setStatus("Não consegui ler o Google Sheets. Tentando backup local...");
    }
  } else {
    setStatus("Google Sheets ainda não configurado. Usando backup local.");
  }

  try {
    const response = await fetch(CONFIG.jsonFallback, { cache: "no-store" });
    if (!response.ok) throw new Error("Arquivo produtos.json não encontrado.");
    const rows = await response.json();
    setProducts(rows);
    setStatus("Produtos carregados do backup produtos.json.");
  } catch (jsonError) {
    console.error(jsonError);
    setProducts([]);
    setStatus("Não foi possível carregar os produtos. Verifique o link do Google Sheets em app.js.");
  }
}

function buildGoogleSheetsCsvUrl(url) {
  const rawUrl = String(url || "").trim();
  if (!rawUrl) return "";

  try {
    const parsedUrl = new URL(rawUrl);

    // Se o usuário colar o link normal da planilha, convertemos para CSV automaticamente.
    // Exemplo aceito: https://docs.google.com/spreadsheets/d/ID_DA_PLANILHA/edit?gid=0#gid=0
    const sheetIdMatch = parsedUrl.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (sheetIdMatch) {
      const sheetId = sheetIdMatch[1];
      const gidFromSearch = parsedUrl.searchParams.get("gid");
      const gidFromHash = parsedUrl.hash.match(/gid=(\d+)/)?.[1];
      const gid = gidFromSearch || gidFromHash || "0";

      if (rawUrl.includes("output=csv") || rawUrl.includes("tqx=out:csv")) {
        return rawUrl;
      }

      return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`;
    }

    return rawUrl;
  } catch (error) {
    console.warn("URL do Google Sheets inválida.", error);
    return "";
  }
}

async function fetchGoogleSheetRows(url) {
  const separator = url.includes("?") ? "&" : "?";
  const noCacheUrl = `${url}${separator}_=${Date.now()}`;

  const response = await fetch(noCacheUrl, { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível acessar a planilha.");

  const csvText = await response.text();

  if (!csvText.trim()) throw new Error("A planilha está vazia.");
  if (csvText.trim().startsWith("<") || csvText.toLowerCase().includes("<html")) {
    throw new Error("O link retornou uma página HTML. Publique a planilha na web ou deixe o acesso como público.");
  }

  return csvToObjects(csvText);
}

function csvToObjects(csvText) {
  const rows = parseCsv(csvText);
  if (!rows.length) return [];

  const headers = rows[0].map(header => normalizeHeader(header));

  return rows.slice(1)
    .filter(row => row.some(cell => String(cell || "").trim() !== ""))
    .map(row => {
      const object = {};
      headers.forEach((header, index) => {
        if (!header) return;
        object[header] = row[index] ?? "";
      });
      return object;
    });
}

function parseCsv(text) {
  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        value += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (char === delimiter && !insideQuotes) {
      row.push(value);
      value = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") index += 1;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      continue;
    }

    value += char;
  }

  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }

  return rows;
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || "";
  const commaCount = countCharacterOutsideQuotes(firstLine, ",");
  const semicolonCount = countCharacterOutsideQuotes(firstLine, ";");
  return semicolonCount > commaCount ? ";" : ",";
}

function countCharacterOutsideQuotes(text, character) {
  let count = 0;
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const current = text[index];
    const next = text[index + 1];

    if (current === '"') {
      if (insideQuotes && next === '"') {
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (current === character && !insideQuotes) {
      count += 1;
    }
  }

  return count;
}

function normalizeHeader(value) {
  return String(value || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function setStatus(message) {
  if (els.statusMessage) {
    els.statusMessage.textContent = message;
  }
}

function setProducts(rows) {
  state.products = rows
    .map(normalizeProduct)
    .filter(product => product.ativo === "sim");

  populateCategories();
  applyFilters();
}

function normalizeImageUrl(imageUrl) {
  const value = String(imageUrl || "").trim();

  if (!value) {
    return "assets/produtos/caneca-personalizada.svg";
  }

  // Aceita links normais do Google Drive
  if (value.includes("drive.google.com")) {
    const fileMatch = value.match(/\/file\/d\/([^/]+)/);
    const idMatch = value.match(/[?&]id=([^&]+)/);

    const fileId = fileMatch?.[1] || idMatch?.[1];

    if (fileId) {
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
    }
  }

  return value;
}

function normalizeProduct(row) {
  return {
    ativo: clean(row.ativo || "sim"),
    id: String(row.id || cryptoRandomId()).trim(),
    nome: String(row.nome || "Produto sem nome").trim(),
    categoria: String(row.categoria || "Outros").trim(),
    preco: toNumber(row.preco),
    descricao_curta: String(row.descricao_curta || row.descricao_curta_card || "").trim(),
    descricao_completa: String(row.descricao_completa || row.descricao_curta || row.descricao_curta_card || "").trim(),
    imagem: normalizeImageUrl(row.imagem),
    personalizavel: clean(row.personalizavel || "nao"),
    permite_upload: clean(row.permite_upload || "nao"),
    modelos_prontos: splitOptions(row.modelos_prontos),
    prazo_producao: String(row.prazo_producao || "A combinar").trim(),
    entrega: String(row.entrega || "Fortaleza e região metropolitana").trim(),
    estoque: Number(row.estoque || 0),
    destaque: clean(row.destaque || "nao"),
    tags: String(row.tags || "").toLowerCase()
  };
}

function clean(value) {
  return String(value || "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function toNumber(value) {
  if (typeof value === "number") return value;

  const text = String(value || "")
    .replace("R$", "")
    .replace(/\s/g, "")
    .replace(/[^0-9,.-]/g, "")
    .trim();

  if (!text) return 0;

  // Formato brasileiro: 39,90 ou 1.299,90
  if (text.includes(",")) {
    return Number(text.replace(/\./g, "").replace(",", ".")) || 0;
  }

  // Formato internacional: 39.90
  return Number(text) || 0;
}

function splitOptions(value) {
  return String(value || "")
    .split("|")
    .map(item => item.trim())
    .filter(Boolean);
}

function cryptoRandomId() {
  return `ID-${Math.random().toString(36).slice(2, 10)}`;
}

function populateCategories() {
  const categories = [...new Set(state.products.map(p => p.categoria))].sort();
  els.categoryFilter.innerHTML = `<option value="todos">Todas as categorias</option>`;
  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    els.categoryFilter.appendChild(option);
  });
}

function applyFilters() {
  const search = clean(els.searchInput.value);
  const category = els.categoryFilter.value;
  const sort = els.sortFilter.value;

  let filtered = state.products.filter(product => {
    const matchCategory = category === "todos" || product.categoria === category;
    const haystack = clean(`${product.nome} ${product.categoria} ${product.descricao_curta} ${product.tags}`);
    const matchSearch = !search || haystack.includes(search);
    return matchCategory && matchSearch;
  });

  if (sort === "menor-preco") filtered.sort((a, b) => a.preco - b.preco);
  if (sort === "maior-preco") filtered.sort((a, b) => b.preco - a.preco);
  if (sort === "nome") filtered.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  if (sort === "destaque") filtered.sort((a, b) => Number(b.destaque === "sim") - Number(a.destaque === "sim"));

  state.filtered = filtered;
  renderProducts();
}

function renderProducts() {
  els.productsGrid.innerHTML = "";

  if (!state.filtered.length) {
    els.productsGrid.innerHTML = `<div class="empty-cart">Nenhum produto encontrado.</div>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  state.filtered.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";
    card.innerHTML = `
      <div class="product-image">
        <img src="${escapeAttribute(product.imagem)}" alt="${escapeAttribute(product.nome)}" loading="lazy" onerror="this.src='assets/produtos/caneca-personalizada.svg'" />
        <div class="badges">
          ${product.destaque === "sim" ? `<span class="badge">Destaque</span>` : ""}
          ${product.personalizavel === "sim" ? `<span class="badge light">Personalizável</span>` : ""}
        </div>
      </div>
      <div class="product-body">
        <span class="product-category">${escapeHtml(product.categoria)}</span>
        <h3>${escapeHtml(product.nome)}</h3>
        <p>${escapeHtml(product.descricao_curta)}</p>
        <div class="price-line">
          <span class="price">${formatMoney(product.preco)}</span>
        </div>
        <div class="product-actions">
          <button class="btn primary" type="button" data-open-product="${escapeAttribute(product.id)}">
            ${product.personalizavel === "sim" ? "Personalizar e comprar" : "Comprar"}
          </button>
          <button class="btn secondary" type="button" data-whatsapp-product="${escapeAttribute(product.id)}">
            Tirar dúvida
          </button>
        </div>
      </div>
    `;
    fragment.appendChild(card);
  });

  els.productsGrid.appendChild(fragment);

  document.querySelectorAll("[data-open-product]").forEach(button => {
    button.addEventListener("click", () => openProduct(button.dataset.openProduct));
  });

  document.querySelectorAll("[data-whatsapp-product]").forEach(button => {
    button.addEventListener("click", () => sendProductQuestion(button.dataset.whatsappProduct));
  });
}

function openProduct(productId) {
  const product = state.products.find(item => item.id === productId);
  if (!product) return;

  state.selectedProduct = product;

  els.modalContent.innerHTML = `
    <div class="modal-grid">
      <div class="modal-image">
        <img src="${escapeAttribute(product.imagem)}" alt="${escapeAttribute(product.nome)}" onerror="this.src='assets/produtos/caneca-personalizada.svg'" />
      </div>

      <div class="modal-info">
        <span class="pill">${escapeHtml(product.categoria)}</span>
        <h2>${escapeHtml(product.nome)}</h2>
        <strong class="price">${formatMoney(product.preco)}</strong>
        <p>${escapeHtml(product.descricao_completa)}</p>
        <p><strong>Prazo de produção:</strong> ${escapeHtml(product.prazo_producao)}</p>
        <p><strong>Entrega:</strong> ${escapeHtml(product.entrega)}</p>

        <form id="addToCartForm" class="custom-form">
          <h3>${product.personalizavel === "sim" ? "Personalize seu pedido" : "Comprar produto"}</h3>

          ${product.personalizavel === "sim" ? renderCustomizationForm(product) : ""}

          <label class="qty-line">Quantidade
            <input name="quantidade" type="number" min="1" value="1" required />
          </label>

          <button class="btn primary full" type="submit">Adicionar ao carrinho</button>
        </form>
      </div>
    </div>
  `;

  els.productModal.showModal();

  const fileInput = document.getElementById("imagemCliente");
  if (fileInput) {
    fileInput.addEventListener("change", handleFilePreview);
  }

  document.getElementById("addToCartForm").addEventListener("submit", addProductToCart);
}

function renderCustomizationForm(product) {
  const modelOptions = product.modelos_prontos.length
    ? product.modelos_prontos.map(model => `<option value="${escapeAttribute(model)}">${escapeHtml(model)}</option>`).join("")
    : `<option value="">Sem modelos cadastrados</option>`;

  return `
    <label>Escolha uma opção
      <select name="tipoPersonalizacao">
        <option value="Quero enviar minha ideia">Quero enviar minha ideia</option>
        <option value="Quero usar um modelo pronto">Quero usar um modelo pronto</option>
      </select>
    </label>

    <label>Modelo pronto da loja
      <select name="modeloPronto">
        <option value="">Selecionar modelo</option>
        ${modelOptions}
      </select>
    </label>

    ${product.permite_upload === "sim" ? `
      <label>Enviar imagem para personalização
        <input id="imagemCliente" name="imagemCliente" type="file" accept="image/png,image/jpeg,image/webp" />
      </label>
      <div id="uploadPreview" class="upload-preview">
        <img id="previewImage" alt="Prévia da imagem enviada" />
        <span id="previewText"></span>
      </div>
    ` : ""}

    <label>Nome para personalizar
      <input name="nomePersonalizado" placeholder="Ex.: Maria, Ana e João..." />
    </label>

    <label>Frase ou mensagem
      <input name="frasePersonalizada" placeholder="Ex.: Feliz aniversário, eu te amo..." />
    </label>

    <label>Observações
      <textarea name="observacoesPersonalizacao" placeholder="Explique cores, tema, detalhes da arte, itens da cesta etc."></textarea>
    </label>
  `;
}

function handleFilePreview(event) {
  const file = event.target.files?.[0];
  const preview = document.getElementById("uploadPreview");
  const previewImage = document.getElementById("previewImage");
  const previewText = document.getElementById("previewText");

  if (!file) {
    preview.classList.remove("show");
    return;
  }

  preview.classList.add("show");
  previewText.textContent = `${file.name} · ${Math.round(file.size / 1024)} KB`;

  const reader = new FileReader();
  reader.onload = e => {
    previewImage.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function addProductToCart(event) {
  event.preventDefault();

  const product = state.selectedProduct;
  if (!product) return;

  const formData = new FormData(event.target);
  const file = formData.get("imagemCliente");

  const item = {
    cartId: cryptoRandomId(),
    id: product.id,
    nome: product.nome,
    categoria: product.categoria,
    preco: product.preco,
    imagem: product.imagem,
    quantidade: Number(formData.get("quantidade") || 1),
    personalizavel: product.personalizavel,
    personalizacao: product.personalizavel === "sim" ? {
      tipo: formData.get("tipoPersonalizacao") || "",
      modelo: formData.get("modeloPronto") || "",
      nome: formData.get("nomePersonalizado") || "",
      frase: formData.get("frasePersonalizada") || "",
      observacoes: formData.get("observacoesPersonalizacao") || "",
      arquivo: file && file.name ? file.name : ""
    } : null
  };

  state.cart.push(item);
  els.productModal.close();
  renderCart();
  openCart();
}

function renderCart() {
  els.cartCount.textContent = state.cart.reduce((sum, item) => sum + item.quantidade, 0);
  els.cartTotal.textContent = formatMoney(getCartTotal());

  if (!state.cart.length) {
    els.cartItems.innerHTML = `<div class="empty-cart">Seu carrinho está vazio.</div>`;
    return;
  }

  els.cartItems.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <img src="${escapeAttribute(item.imagem)}" alt="${escapeAttribute(item.nome)}" onerror="this.src='assets/produtos/caneca-personalizada.svg'" />
      <div>
        <h4>${escapeHtml(item.nome)}</h4>
        <p>${item.quantidade} x ${formatMoney(item.preco)}</p>
        ${item.personalizacao ? `<p>${renderCustomizationSummary(item.personalizacao)}</p>` : ""}
      </div>
      <button type="button" data-remove="${escapeAttribute(item.cartId)}">Remover</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      state.cart = state.cart.filter(item => item.cartId !== button.dataset.remove);
      renderCart();
    });
  });
}

function renderCustomizationSummary(custom) {
  const parts = [];
  if (custom.modelo) parts.push(`Modelo: ${custom.modelo}`);
  if (custom.nome) parts.push(`Nome: ${custom.nome}`);
  if (custom.frase) parts.push(`Frase: ${custom.frase}`);
  if (custom.arquivo) parts.push(`Imagem: ${custom.arquivo}`);
  return escapeHtml(parts.join(" · ") || "Personalização a combinar");
}

function openCart() {
  closeMobileMenu();
  renderCart();
  els.cartDrawer.classList.add("open");
  els.overlay.classList.add("show");
  els.cartDrawer.setAttribute("aria-hidden", "false");
}

function closeCart() {
  els.cartDrawer.classList.remove("open");
  els.overlay.classList.remove("show");
  els.cartDrawer.setAttribute("aria-hidden", "true");
}

function getCartTotal() {
  return state.cart.reduce((sum, item) => sum + item.preco * item.quantidade, 0);
}

function sendCartToWhatsApp(event) {
  event.preventDefault();

  if (!state.cart.length) {
    alert("Adicione pelo menos um produto ao carrinho.");
    return;
  }

  const form = new FormData(event.target);
  const lines = [];

  lines.push(`Olá, vim pelo site da ${CONFIG.storeName} e quero finalizar este pedido:`);
  lines.push("");
  lines.push("*DADOS DO CLIENTE*");
  lines.push(`Nome: ${form.get("cliente") || ""}`);
  lines.push(`WhatsApp: ${form.get("telefone") || ""}`);
  lines.push(`Cidade: ${form.get("cidade") || ""}`);
  lines.push(`Bairro: ${form.get("bairro") || ""}`);
  lines.push(`Data desejada: ${form.get("data") || "A combinar"}`);
  lines.push(`Observação geral: ${form.get("observacao") || "Nenhuma"}`);
  lines.push("");
  lines.push("*PRODUTOS*");

  state.cart.forEach((item, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${item.nome}`);
    lines.push(`Categoria: ${item.categoria}`);
    lines.push(`Quantidade: ${item.quantidade}`);
    lines.push(`Valor unitário: ${formatMoney(item.preco)}`);
    lines.push(`Subtotal: ${formatMoney(item.preco * item.quantidade)}`);

    if (item.personalizacao) {
      lines.push("Personalização:");
      lines.push(`- Tipo: ${item.personalizacao.tipo || "A combinar"}`);
      lines.push(`- Modelo escolhido: ${item.personalizacao.modelo || "Não informado"}`);
      lines.push(`- Nome: ${item.personalizacao.nome || "Não informado"}`);
      lines.push(`- Frase/mensagem: ${item.personalizacao.frase || "Não informado"}`);
      lines.push(`- Observações: ${item.personalizacao.observacoes || "Nenhuma"}`);

      if (item.personalizacao.arquivo) {
        lines.push(`- Imagem selecionada no site: ${item.personalizacao.arquivo}`);
        lines.push("- Vou anexar a imagem aqui na conversa do WhatsApp.");
      }
    }
  });

  lines.push("");
  lines.push(`*TOTAL ESTIMADO:* ${formatMoney(getCartTotal())}`);
  lines.push("");
  lines.push("Pode confirmar prazo, taxa de entrega e pagamento?");

  openWhatsApp(lines.join("\n"));
}

function sendProductQuestion(productId) {
  const product = state.products.find(item => item.id === productId);
  if (!product) return;

  const message = `Olá, vim pelo site da Hello Sweet e tenho interesse no produto: ${product.nome} (${formatMoney(product.preco)}). Pode me ajudar?`;
  openWhatsApp(message);
}

function openWhatsApp(message) {
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
}

function formatMoney(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value || 0);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
