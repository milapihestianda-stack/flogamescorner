// ===== STORAGE HELPERS =====
var STORAGE_KEY = 'gameOrderAdmin_orders';

function loadOrders() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function saveOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

// ===== STATE =====
var orders = loadOrders();
var currentPage = 'dashboard';
var editingId = null;
var deleteTargetId = null;
var sortField = 'deadline';
var sortAsc = true;
var filterStatus = 'all';
var filterPayment = 'all';
var searchQuery = '';

// ===== NAVIGATION =====
function navigate(page) {
  currentPage = page;
  var pages = document.querySelectorAll('.page');
  for (var i = 0; i < pages.length; i++) {
    pages[i].classList.remove('active');
  }
  var target = document.getElementById('page-' + page);
  if (target) target.classList.add('active');

  var navItems = document.querySelectorAll('.nav-item');
  for (var j = 0; j < navItems.length; j++) {
    navItems[j].classList.remove('active');
    if (navItems[j].getAttribute('data-page') === page) {
      navItems[j].classList.add('active');
    }
  }

  var topbarTitle = document.getElementById('topbar-title');
  var topbarIcon = document.getElementById('topbar-icon');
  if (page === 'dashboard') {
    topbarTitle.textContent = 'Dashboard';
    topbarIcon.textContent = '📊';
    renderDashboard();
  } else if (page === 'orders') {
    topbarTitle.textContent = 'Daftar Order';
    topbarIcon.textContent = '🛒';
    renderOrdersPage();
  }
}

// ===== ID GENERATOR =====
function generateId() {
  return 'ord_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
}

// ===== FORMAT CURRENCY =====
function formatRp(num) {
  var n = parseInt(num, 10);
  if (isNaN(n)) n = 0;
  return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// ===== FORMAT DATE =====
function formatDate(dateStr) {
  if (!dateStr) return '-';
  var parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  var months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  var day = parseInt(parts[2], 10);
  var mon = parseInt(parts[1], 10) - 1;
  var year = parts[0];
  return day + ' ' + months[mon] + ' ' + year;
}

function getTodayStr() {
  var d = new Date();
  var y = d.getFullYear();
  var m = ('0' + (d.getMonth() + 1)).slice(-2);
  var day = ('0' + d.getDate()).slice(-2);
  return y + '-' + m + '-' + day;
}

function deadlineClass(dateStr) {
  if (!dateStr) return '';
  var today = new Date();
  today.setHours(0,0,0,0);
  var dl = new Date(dateStr);
  dl.setHours(0,0,0,0);
  var diff = (dl - today) / (1000 * 60 * 60 * 24);
  if (diff < 0) return 'deadline-overdue';
  if (diff <= 2) return 'deadline-near';
  return '';
}

// ===== BADGE HELPERS =====
function orderStatusBadge(status) {
  var map = {
    'Pending': '<span class="badge badge-pending">&#9679; Pending</span>',
    'Diproses': '<span class="badge badge-process">&#9679; Diproses</span>',
    'Delay': '<span class="badge badge-delay">&#9679; Delay</span>',
    'Berhasil': '<span class="badge badge-success">&#9679; Berhasil</span>'
  };
  return map[status] || '<span class="badge">' + status + '</span>';
}

function paymentStatusBadge(status) {
  var map = {
    'Belum Bayar': '<span class="badge badge-unpaid">&#9675; Belum Bayar</span>',
    'DP': '<span class="badge badge-dp">&#9679; DP</span>',
    'Lunas': '<span class="badge badge-paid">&#10003; Lunas</span>'
  };
  return map[status] || '<span class="badge">' + status + '</span>';
}

// ===== DASHBOARD =====
function renderDashboard() {
  var total = orders.length;
  var pending = 0;
  var diproses = 0;
  var berhasil = 0;
  var omzet = 0;
  var profit = 0;

  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    if (o.orderStatus === 'Pending') pending++;
    if (o.orderStatus === 'Diproses') diproses++;
    if (o.orderStatus === 'Berhasil') berhasil++;
    omzet += parseInt(o.total, 10) || 0;
    profit += parseInt(o.profit, 10) || 0;
  }

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-diproses').textContent = diproses;
  document.getElementById('stat-berhasil').textContent = berhasil;
  document.getElementById('stat-omzet').textContent = formatRp(omzet);
  document.getElementById('stat-profit').textContent = formatRp(profit);

  // Recent orders
  var recentList = document.getElementById('recent-list');
  var sorted = orders.slice().sort(function(a, b) {
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  var recent = sorted.slice(0, 6);
  if (recent.length === 0) {
    recentList.innerHTML = '<div class="table-empty"><div class="empty-icon">📋</div><p>Belum ada order masuk.</p></div>';
    return;
  }
  var html = '';
  for (var j = 0; j < recent.length; j++) {
    var r = recent[j];
    var initial = r.customerName ? r.customerName.charAt(0).toUpperCase() : '?';
    html += '<div class="recent-item">';
    html += '<div class="recent-avatar">' + initial + '</div>';
    html += '<div class="recent-info"><div class="recent-name">' + escHtml(r.customerName) + '</div>';
    html += '<div class="recent-game">' + escHtml(r.game) + ' &bull; ' + escHtml(r.product) + '</div></div>';
    html += '<div class="recent-right"><div class="recent-amount">' + formatRp(r.total) + '</div>';
    html += '<div class="recent-date">' + formatDate(r.deadline) + '</div></div>';
    html += '</div>';
  }
  recentList.innerHTML = html;
}

// ===== ORDERS PAGE =====
function renderOrdersPage() {
  renderSummaryBar();
  renderTable();
}

function renderSummaryBar() {
  var total = orders.length;
  var omzet = 0;
  var profit = 0;
  for (var i = 0; i < orders.length; i++) {
    omzet += parseInt(orders[i].total, 10) || 0;
    profit += parseInt(orders[i].profit, 10) || 0;
  }
  document.getElementById('sum-total').textContent = total;
  document.getElementById('sum-omzet').textContent = formatRp(omzet);
  document.getElementById('sum-profit').textContent = formatRp(profit);
}

function getFilteredOrders() {
  var result = orders.slice();

  // Search
  if (searchQuery) {
    var q = searchQuery.toLowerCase();
    result = result.filter(function(o) {
      return (
        (o.customerName || '').toLowerCase().indexOf(q) !== -1 ||
        (o.whatsapp || '').toLowerCase().indexOf(q) !== -1 ||
        (o.game || '').toLowerCase().indexOf(q) !== -1 ||
        (o.nickname || '').toLowerCase().indexOf(q) !== -1 ||
        (o.product || '').toLowerCase().indexOf(q) !== -1
      );
    });
  }

  // Filter status order
  if (filterStatus !== 'all') {
    result = result.filter(function(o) { return o.orderStatus === filterStatus; });
  }

  // Filter payment
  if (filterPayment !== 'all') {
    result = result.filter(function(o) { return o.paymentStatus === filterPayment; });
  }

  // Sort
  result.sort(function(a, b) {
    var va, vb;
    if (sortField === 'deadline') {
      va = a.deadline || '9999-99-99';
      vb = b.deadline || '9999-99-99';
    } else if (sortField === 'createdAt') {
      va = a.createdAt || 0;
      vb = b.createdAt || 0;
    } else if (sortField === 'total') {
      va = parseInt(a.total, 10) || 0;
      vb = parseInt(b.total, 10) || 0;
    } else {
      va = (a[sortField] || '').toString().toLowerCase();
      vb = (b[sortField] || '').toString().toLowerCase();
    }
    if (va < vb) return sortAsc ? -1 : 1;
    if (va > vb) return sortAsc ? 1 : -1;
    return 0;
  });

  return result;
}

function renderTable() {
  var tbody = document.getElementById('orders-tbody');
  var filtered = getFilteredOrders();

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12"><div class="table-empty"><div class="empty-icon">📦</div><p>Tidak ada order ditemukan.</p></div></td></tr>';
    return;
  }

  var html = '';
  for (var i = 0; i < filtered.length; i++) {
    var o = filtered[i];
    var dlClass = deadlineClass(o.deadline);
    html += '<tr>';
    html += '<td><div class="td-customer">' + escHtml(o.customerName) + '</div><div class="td-wa">' + escHtml(o.whatsapp) + '</div></td>';
    html += '<td><div class="td-game">' + escHtml(o.game) + '</div><div style="font-size:11px;color:var(--text-muted)">' + escHtml(o.nickname) + ' #' + escHtml(o.gameId) + '</div></td>';
    html += '<td>' + escHtml(o.server) + '</td>';
    html += '<td>' + escHtml(o.product) + ' x' + escHtml(String(o.qty || 1)) + '</td>';
    html += '<td>' + paymentStatusBadge(o.paymentStatus) + '</td>';
    html += '<td>' + orderStatusBadge(o.orderStatus) + '</td>';
    html += '<td class="' + dlClass + '">' + formatDate(o.deadline) + '</td>';
    html += '<td class="td-price">' + formatRp(o.sellPrice) + '</td>';
    html += '<td class="td-price">' + formatRp(o.total) + '</td>';
    html += '<td class="td-profit">' + formatRp(o.profit) + '</td>';
    html += '<td style="font-size:11px;color:var(--text-muted);max-width:100px;white-space:normal">' + escHtml(o.notes || '-') + '</td>';
    html += '<td><div class="td-actions">';
    html += '<button class="btn btn-secondary btn-sm" onclick="openEditModal(\'' + o.id + '\')">&#9998; Edit</button>';
    html += '<button class="btn btn-danger btn-sm" onclick="openConfirmDelete(\'' + o.id + '\')">&#128465;</button>';
    html += '</div></td>';
    html += '</tr>';
  }
  tbody.innerHTML = html;
}

function setSortField(field) {
  if (sortField === field) {
    sortAsc = !sortAsc;
  } else {
    sortField = field;
    sortAsc = true;
  }
  updateSortHeaders();
  renderTable();
}

function updateSortHeaders() {
  var ths = document.querySelectorAll('thead th[data-sort]');
  for (var i = 0; i < ths.length; i++) {
    ths[i].classList.remove('sort-active');
    if (ths[i].getAttribute('data-sort') === sortField) {
      ths[i].classList.add('sort-active');
      ths[i].setAttribute('title', sortAsc ? 'Urutkan Turun' : 'Urutkan Naik');
    }
  }
}

// ===== ESCAPE HTML =====
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ===== MODAL =====
function openAddModal() {
  editingId = null;
  document.getElementById('modal-title-text').textContent = 'Tambah Order Baru';
  resetForm();
  document.getElementById('modal-overlay').classList.add('open');
}

function openEditModal(id) {
  var order = null;
  for (var i = 0; i < orders.length; i++) {
    if (orders[i].id === id) { order = orders[i]; break; }
  }
  if (!order) return;
  editingId = id;
  document.getElementById('modal-title-text').textContent = 'Edit Order';
  fillForm(order);
  calcTotals();
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editingId = null;
}

function resetForm() {
  var fields = ['f-customer','f-wa','f-game','f-nickname','f-id','f-server','f-product','f-qty','f-modal','f-jual','f-payment','f-status','f-deadline','f-notes'];
  for (var i = 0; i < fields.length; i++) {
    var el = document.getElementById(fields[i]);
    if (!el) continue;
    if (el.tagName === 'SELECT') {
      el.selectedIndex = 0;
    } else {
      el.value = '';
    }
  }
  var qtyEl = document.getElementById('f-qty');
  if (qtyEl) qtyEl.value = '1';
  document.getElementById('f-total').textContent = 'Rp 0';
  document.getElementById('f-profit').textContent = 'Rp 0';
}

function fillForm(o) {
  var setVal = function(id, val) {
    var el = document.getElementById(id);
    if (el) el.value = val || '';
  };
  setVal('f-customer', o.customerName);
  setVal('f-wa', o.whatsapp);
  setVal('f-game', o.game);
  setVal('f-nickname', o.nickname);
  setVal('f-id', o.gameId);
  setVal('f-server', o.server);
  setVal('f-product', o.product);
  setVal('f-qty', o.qty || 1);
  setVal('f-modal', o.modalPrice);
  setVal('f-jual', o.sellPrice);
  setVal('f-payment', o.paymentStatus);
  setVal('f-status', o.orderStatus);
  setVal('f-deadline', o.deadline);
  setVal('f-notes', o.notes);
}

function calcTotals() {
  var qty = parseInt(document.getElementById('f-qty').value, 10) || 0;
  var modal = parseInt(document.getElementById('f-modal').value, 10) || 0;
  var jual = parseInt(document.getElementById('f-jual').value, 10) || 0;
  var total = jual * qty;
  var profit = (jual - modal) * qty;
  document.getElementById('f-total').textContent = formatRp(total);
  document.getElementById('f-profit').textContent = formatRp(profit);
}

function saveOrder() {
  var customerName = document.getElementById('f-customer').value.trim();
  var whatsapp = document.getElementById('f-wa').value.trim();
  var game = document.getElementById('f-game').value.trim();
  var nickname = document.getElementById('f-nickname').value.trim();
  var gameId = document.getElementById('f-id').value.trim();
  var server = document.getElementById('f-server').value.trim();
  var product = document.getElementById('f-product').value.trim();
  var qty = parseInt(document.getElementById('f-qty').value, 10) || 1;
  var modalPrice = parseInt(document.getElementById('f-modal').value, 10) || 0;
  var sellPrice = parseInt(document.getElementById('f-jual').value, 10) || 0;
  var paymentStatus = document.getElementById('f-payment').value;
  var orderStatus = document.getElementById('f-status').value;
  var deadline = document.getElementById('f-deadline').value;
  var notes = document.getElementById('f-notes').value.trim();

  if (!customerName) { showToast('Nama customer wajib diisi!', 'danger'); return; }
  if (!game) { showToast('Nama game wajib diisi!', 'danger'); return; }
  if (!product) { showToast('Produk wajib diisi!', 'danger'); return; }

  var total = sellPrice * qty;
  var profit = (sellPrice - modalPrice) * qty;

  var order = {
    id: editingId || generateId(),
    customerName: customerName,
    whatsapp: whatsapp,
    game: game,
    nickname: nickname,
    gameId: gameId,
    server: server,
    product: product,
    qty: qty,
    modalPrice: modalPrice,
    sellPrice: sellPrice,
    paymentStatus: paymentStatus,
    orderStatus: orderStatus,
    deadline: deadline,
    notes: notes,
    total: total,
    profit: profit,
    createdAt: Date.now()
  };

  if (editingId) {
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].id === editingId) {
        order.createdAt = orders[i].createdAt;
        orders[i] = order;
        break;
      }
    }
    showToast('Order berhasil diupdate!', 'success');
  } else {
    orders.push(order);
    showToast('Order baru berhasil ditambahkan!', 'success');
  }

  saveOrders(orders);
  closeModal();
  renderOrdersPage();
  if (currentPage === 'dashboard') renderDashboard();
}

// ===== CONFIRM DELETE =====
function openConfirmDelete(id) {
  deleteTargetId = id;
  document.getElementById('confirm-overlay').classList.add('open');
}

function closeConfirm() {
  document.getElementById('confirm-overlay').classList.remove('open');
  deleteTargetId = null;
}

function confirmDelete() {
  if (!deleteTargetId) return;
  var newOrders = [];
  for (var i = 0; i < orders.length; i++) {
    if (orders[i].id !== deleteTargetId) newOrders.push(orders[i]);
  }
  orders = newOrders;
  saveOrders(orders);
  closeConfirm();
  renderOrdersPage();
  if (currentPage === 'dashboard') renderDashboard();
  showToast('Order berhasil dihapus.', 'danger');
}

// ===== TOAST =====
function showToast(msg, type) {
  var container = document.getElementById('toast-container');
  var toast = document.createElement('div');
  toast.className = 'toast ' + (type || '');
  var icon = type === 'success' ? '&#10003;' : type === 'danger' ? '&#9888;' : '&#9432;';
  toast.innerHTML = '<span>' + icon + '</span><span>' + msg + '</span>';
  container.appendChild(toast);
  setTimeout(function() {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3200);
}

// ===== TOPBAR DATE =====
function updateDate() {
  var el = document.getElementById('topbar-date');
  if (!el) return;
  var d = new Date();
  var days = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  var months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  el.textContent = days[d.getDay()] + ', ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', function() {
  updateDate();

  // Nav items
  var navItems = document.querySelectorAll('.nav-item');
  for (var i = 0; i < navItems.length; i++) {
    (function(item) {
      item.addEventListener('click', function() {
        var page = item.getAttribute('data-page');
        if (page) navigate(page);
      });
    })(navItems[i]);
  }

  // Sort headers
  var ths = document.querySelectorAll('thead th[data-sort]');
  for (var j = 0; j < ths.length; j++) {
    (function(th) {
      th.addEventListener('click', function() {
        setSortField(th.getAttribute('data-sort'));
      });
    })(ths[j]);
  }

  // Search
  var searchEl = document.getElementById('search-input');
  if (searchEl) {
    searchEl.addEventListener('input', function() {
      searchQuery = searchEl.value;
      renderTable();
    });
  }

  // Filter status order
  var filterStatusEl = document.getElementById('filter-status');
  if (filterStatusEl) {
    filterStatusEl.addEventListener('change', function() {
      filterStatus = filterStatusEl.value;
      renderTable();
    });
  }

  // Filter payment
  var filterPayEl = document.getElementById('filter-payment');
  if (filterPayEl) {
    filterPayEl.addEventListener('change', function() {
      filterPayment = filterPayEl.value;
      renderTable();
    });
  }

  // Form inputs for auto-calc
  var calcInputs = ['f-qty','f-modal','f-jual'];
  for (var k = 0; k < calcInputs.length; k++) {
    (function(id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', calcTotals);
    })(calcInputs[k]);
  }

  // Add order button
  var addBtn = document.getElementById('btn-add-order');
  if (addBtn) addBtn.addEventListener('click', openAddModal);

  // Modal close
  var modalClose = document.getElementById('modal-close');
  if (modalClose) modalClose.addEventListener('click', closeModal);

  var modalOverlay = document.getElementById('modal-overlay');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', function(e) {
      if (e.target === modalOverlay) closeModal();
    });
  }

  // Save order
  var saveBtn = document.getElementById('btn-save-order');
  if (saveBtn) saveBtn.addEventListener('click', saveOrder);

  // Confirm delete
  var confirmOk = document.getElementById('btn-confirm-delete');
  if (confirmOk) confirmOk.addEventListener('click', confirmDelete);

  var confirmCancel = document.getElementById('btn-confirm-cancel');
  if (confirmCancel) confirmCancel.addEventListener('click', closeConfirm);

  var confirmOverlay = document.getElementById('confirm-overlay');
  if (confirmOverlay) {
    confirmOverlay.addEventListener('click', function(e) {
      if (e.target === confirmOverlay) closeConfirm();
    });
  }

  // Start on dashboard
  navigate('dashboard');
});
