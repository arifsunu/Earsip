// ============================================================
//  DIGITALISASI KEARSIPAN — Code.gs
//  Google Apps Script Backend
//  Versi: 2.0 — Fixed DriveApp access + Sheet Init
// ============================================================

// ──────────────────────────────────────────────────────────
//  KONFIGURASI UTAMA
// ──────────────────────────────────────────────────────────
const CONFIG = {
  ROOT_FOLDER_ID : 'GANTI_DENGAN_FOLDER_ID_ANDA',
  SPREADSHEET_ID : 'GANTI_DENGAN_SPREADSHEET_ID_ANDA',

  SUBFOLDERS: [
    'Dokumen LHP',
    'Dokumentasi',
    'DUMAS',
    'MCSP KPK',
    'Surat Masuk',
    'Surat Keluar',
    'Undangan'
  ],

  SHEETS: {
    USERS       : 'Users',
    SURAT_MASUK : 'Surat Masuk',
    SURAT_KELUAR: 'Surat Keluar',
    UNDANGAN    : 'Undangan',
    SPT         : 'SPT',
    ARSIP       : 'Arsip'
  },

  SHEET_HEADERS: {
    'Users'       : ['ID','Username','Password','Nama','Role','CreatedAt'],
    'Surat Masuk' : ['ID','Nomor Surat','Tanggal','Pengirim','Perihal','Kategori','File URL','File Name','File ID','Catatan','CreatedAt'],
    'Surat Keluar': ['ID','Nomor Surat','Tanggal','Tujuan','Perihal','Kategori','File URL','File Name','File ID','Catatan','CreatedAt'],
    'Undangan'    : ['ID','Nomor Surat','Tanggal','Penyelenggara','Perihal','Lokasi','File URL','File Name','File ID','Catatan','CreatedAt'],
    'SPT'         : ['ID','Nomor SPT','Nama','NIP','Jabatan','Tujuan','Keperluan','Tanggal Berangkat','Tanggal Kembali','Keterangan','CreatedAt'],
    'Arsip'       : ['ID','Nama File','Kategori','Folder','File URL','File Name','File ID','Deskripsi','Ukuran','CreatedAt']
  },

  DEFAULT_ADMIN: {
    username: 'admin',
    password: 'admin123',
    nama    : 'Administrator',
    role    : 'ADMIN'
  }
};

// ──────────────────────────────────────────────────────────
//  ENTRY POINT — Web App
// ──────────────────────────────────────────────────────────
function doGet(e) {
  initSystem();
  return HtmlService
    .createHtmlOutputFromFile('index')
    .setTitle('Digitalisasi Kearsipan')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ──────────────────────────────────────────────────────────
//  ENTRY POINT — REST API (untuk Vercel/external)
//  Deploy sebagai Web App dengan akses "Anyone"
//  Method: POST dengan body JSON { action, payload }
// ──────────────────────────────────────────────────────────
function doPost(e) {
  try {
    var body    = JSON.parse(e.postData.contents);
    var action  = body.action;
    var payload = body.payload || {};
    var apiKey  = body.apiKey || '';

    // Validasi API Key sederhana (set di PropertiesService)
    var validKey = PropertiesService.getScriptProperties().getProperty('API_KEY');
    if (validKey && apiKey !== validKey) {
      return _jsonResponse({ success: false, message: 'Unauthorized' }, 401);
    }

    var result;
    switch (action) {
      case 'login'              : result = loginUser(payload.username, payload.password); break;
      case 'getDashboard'       : result = getDashboardData(); break;
      case 'saveSuratMasuk'     : result = saveSuratMasuk(payload.data, payload.fileData); break;
      case 'getSuratMasuk'      : result = getSuratMasuk(); break;
      case 'deleteSuratMasuk'   : result = deleteSuratMasuk(payload.id); break;
      case 'saveSuratKeluar'    : result = saveSuratKeluar(payload.data, payload.fileData); break;
      case 'getSuratKeluar'     : result = getSuratKeluar(); break;
      case 'deleteSuratKeluar'  : result = deleteSuratKeluar(payload.id); break;
      case 'saveUndangan'       : result = saveUndangan(payload.data, payload.fileData); break;
      case 'getUndangan'        : result = getUndangan(); break;
      case 'deleteUndangan'     : result = deleteUndangan(payload.id); break;
      case 'saveSPT'            : result = saveSPT(payload.data); break;
      case 'getSPT'             : result = getSPT(); break;
      case 'deleteSPT'          : result = deleteSPT(payload.id); break;
      case 'saveArsip'          : result = saveArsip(payload.data, payload.fileData); break;
      case 'getArsip'           : result = getArsip(); break;
      case 'deleteArsip'        : result = deleteArsip(payload.id); break;
      case 'getUsers'           : result = getUsers(); break;
      case 'addUser'            : result = addUser(payload.data); break;
      case 'deleteUser'         : result = deleteUser(payload.id); break;
      case 'changePassword'     : result = changePassword(payload.username, payload.oldPassword, payload.newPassword); break;
      case 'initSystem'         : initSystem(); result = { success: true, message: 'System initialized' }; break;
      default                   : result = { success: false, message: 'Unknown action: ' + action };
    }

    return _jsonResponse(result);
  } catch (err) {
    return _jsonResponse({ success: false, message: 'Server error: ' + err.message }, 500);
  }
}

function _jsonResponse(data, code) {
  var output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// ──────────────────────────────────────────────────────────
//  INIT SYSTEM
// ──────────────────────────────────────────────────────────
function initSystem() {
  try {
    _ensureFolders();
    _ensureSheets();
    _ensureDefaultAdmin();
    Logger.log('initSystem: OK');
    return { success: true };
  } catch (err) {
    Logger.log('initSystem ERROR: ' + err.message);
    return { success: false, message: err.message };
  }
}

function _ensureFolders() {
  var root = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
  CONFIG.SUBFOLDERS.forEach(function(name) {
    var found = root.getFoldersByName(name);
    if (!found.hasNext()) {
      root.createFolder(name);
      Logger.log('Folder dibuat: ' + name);
    }
  });
  Logger.log('_ensureFolders: OK');
}

function _ensureSheets() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

  Object.keys(CONFIG.SHEETS).forEach(function(key) {
    var sheetName = CONFIG.SHEETS[key];
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      Logger.log('Sheet dibuat: ' + sheetName);
    }

    var headers = CONFIG.SHEET_HEADERS[sheetName];
    if (!headers) return;

    // Cek apakah header sudah ada dan benar
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      _styleHeader(sheet, headers.length);
      Logger.log('Header dibuat di sheet: ' + sheetName);
    } else {
      // Validasi header yang ada
      var existingHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      var needsUpdate = headers.some(function(h, i) { return existingHeaders[i] !== h; });
      if (needsUpdate) {
        // Tambah kolom baru jika perlu (tanpa hapus data)
        if (headers.length > existingHeaders.length) {
          for (var i = existingHeaders.length; i < headers.length; i++) {
            sheet.getRange(1, i + 1).setValue(headers[i])
              .setBackground('#1a73e8').setFontColor('#ffffff').setFontWeight('bold');
          }
          Logger.log('Header diperbarui di sheet: ' + sheetName);
        }
      }
    }

    // Freeze baris pertama
    if (sheet.getFrozenRows() < 1) sheet.setFrozenRows(1);

    // Auto-resize kolom
    sheet.autoResizeColumns(1, headers.length);
  });

  Logger.log('_ensureSheets: OK');
}

function _styleHeader(sheet, colCount) {
  var headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange
    .setBackground('#1a73e8')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  sheet.setFrozenRows(1);
}

function _ensureDefaultAdmin() {
  var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  if (!sheet) return;

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (var i = 0; i < data.length; i++) {
      if (data[i][1] === CONFIG.DEFAULT_ADMIN.username) {
        Logger.log('Default admin sudah ada');
        return;
      }
    }
  }

  var id = _generateId();
  sheet.appendRow([
    id,
    CONFIG.DEFAULT_ADMIN.username,
    _hashPassword(CONFIG.DEFAULT_ADMIN.password),
    CONFIG.DEFAULT_ADMIN.nama,
    CONFIG.DEFAULT_ADMIN.role,
    new Date().toISOString()
  ]);
  Logger.log('Default admin dibuat: ' + CONFIG.DEFAULT_ADMIN.username);
}

// ──────────────────────────────────────────────────────────
//  AUTH
// ──────────────────────────────────────────────────────────
function loginUser(username, password) {
  try {
    if (!username || !password) {
      return { success: false, message: 'Username dan password wajib diisi.' };
    }

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
    if (!sheet) return { success: false, message: 'Sheet Users tidak ditemukan.' };

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: false, message: 'Tidak ada pengguna terdaftar.' };

    var data   = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
    var hashed = _hashPassword(password);

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      if (String(row[1]).trim() === username.trim() && row[2] === hashed) {
        return {
          success: true,
          message: 'Login berhasil',
          user   : { id: row[0], username: row[1], nama: row[3], role: row[4] }
        };
      }
    }
    return { success: false, message: 'Username atau password salah.' };
  } catch (err) {
    return { success: false, message: 'Error login: ' + err.message };
  }
}

// ──────────────────────────────────────────────────────────
//  DASHBOARD
// ──────────────────────────────────────────────────────────
function getDashboardData() {
  try {
    var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

    function countRows(sheetName) {
      var s = ss.getSheetByName(sheetName);
      if (!s) return 0;
      var last = s.getLastRow();
      return last > 1 ? last - 1 : 0;
    }

    return {
      success     : true,
      suratMasuk  : countRows(CONFIG.SHEETS.SURAT_MASUK),
      suratKeluar : countRows(CONFIG.SHEETS.SURAT_KELUAR),
      undangan    : countRows(CONFIG.SHEETS.UNDANGAN),
      arsip       : countRows(CONFIG.SHEETS.ARSIP),
      spt         : countRows(CONFIG.SHEETS.SPT)
    };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

// ──────────────────────────────────────────────────────────
//  UPLOAD FILE — Fixed DriveApp Access
// ──────────────────────────────────────────────────────────
function _uploadToFolder(folderName, fileData) {
  try {
    if (!fileData || !fileData.content) {
      throw new Error('Data file tidak valid.');
    }

    // Decode base64
    var decoded = Utilities.base64Decode(fileData.content);
    var blob = Utilities.newBlob(decoded, fileData.mimeType || 'application/octet-stream', fileData.name || 'file');

    // Cari atau buat subfolder di root
    var root     = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
    var iter     = root.getFoldersByName(folderName);
    var folder   = iter.hasNext() ? iter.next() : root.createFolder(folderName);

    // Upload file
    var file = folder.createFile(blob);

    // Set sharing: siapa pun yang punya link bisa lihat
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var fileId = file.getId();

    return {
      url : 'https://drive.google.com/file/d/' + fileId + '/view?usp=sharing',
      name: file.getName(),
      id  : fileId
    };
  } catch (err) {
    Logger.log('_uploadToFolder ERROR: ' + err.message);
    throw new Error('Gagal upload file ke Drive: ' + err.message);
  }
}

// ──────────────────────────────────────────────────────────
//  SURAT MASUK
// ──────────────────────────────────────────────────────────
function saveSuratMasuk(data, fileData) {
  try {
    _validateRequired(data, ['nomorSurat', 'tanggal', 'pengirim', 'perihal']);

    var fileResult = { url: '', name: '', id: '' };
    if (fileData && fileData.content) {
      fileResult = _uploadToFolder('Surat Masuk', fileData);
    }

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.SURAT_MASUK);
    var id    = _generateId();

    sheet.appendRow([
      id,
      data.nomorSurat,
      data.tanggal,
      data.pengirim,
      data.perihal,
      data.kategori || 'Umum',
      fileResult.url,
      fileResult.name,
      fileResult.id,
      data.catatan || '-',
      new Date().toISOString()
    ]);

    return { success: true, message: 'Surat Masuk berhasil disimpan.', id: id };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getSuratMasuk()      { return _getSheetData(CONFIG.SHEETS.SURAT_MASUK); }
function deleteSuratMasuk(id) { return _deleteRowById(CONFIG.SHEETS.SURAT_MASUK, id); }

// ──────────────────────────────────────────────────────────
//  SURAT KELUAR
// ──────────────────────────────────────────────────────────
function saveSuratKeluar(data, fileData) {
  try {
    _validateRequired(data, ['nomorSurat', 'tanggal', 'tujuan', 'perihal']);

    var fileResult = { url: '', name: '', id: '' };
    if (fileData && fileData.content) {
      fileResult = _uploadToFolder('Surat Keluar', fileData);
    }

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.SURAT_KELUAR);
    var id    = _generateId();

    sheet.appendRow([
      id,
      data.nomorSurat,
      data.tanggal,
      data.tujuan,
      data.perihal,
      data.kategori || 'Umum',
      fileResult.url,
      fileResult.name,
      fileResult.id,
      data.catatan || '-',
      new Date().toISOString()
    ]);

    return { success: true, message: 'Surat Keluar berhasil disimpan.', id: id };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getSuratKeluar()      { return _getSheetData(CONFIG.SHEETS.SURAT_KELUAR); }
function deleteSuratKeluar(id) { return _deleteRowById(CONFIG.SHEETS.SURAT_KELUAR, id); }

// ──────────────────────────────────────────────────────────
//  UNDANGAN
// ──────────────────────────────────────────────────────────
function saveUndangan(data, fileData) {
  try {
    _validateRequired(data, ['nomorSurat', 'tanggal', 'penyelenggara', 'perihal']);

    var fileResult = { url: '', name: '', id: '' };
    if (fileData && fileData.content) {
      fileResult = _uploadToFolder('Undangan', fileData);
    }

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.UNDANGAN);
    var id    = _generateId();

    sheet.appendRow([
      id,
      data.nomorSurat,
      data.tanggal,
      data.penyelenggara,
      data.perihal,
      data.lokasi || '-',
      fileResult.url,
      fileResult.name,
      fileResult.id,
      data.catatan || '-',
      new Date().toISOString()
    ]);

    return { success: true, message: 'Undangan berhasil disimpan.', id: id };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getUndangan()      { return _getSheetData(CONFIG.SHEETS.UNDANGAN); }
function deleteUndangan(id) { return _deleteRowById(CONFIG.SHEETS.UNDANGAN, id); }

// ──────────────────────────────────────────────────────────
//  SPT
// ──────────────────────────────────────────────────────────
function saveSPT(data) {
  try {
    _validateRequired(data, ['nomorSpt', 'nama', 'nip', 'jabatan', 'tujuan', 'keperluan', 'tglBerangkat', 'tglKembali']);

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.SPT);
    var id    = _generateId();

    sheet.appendRow([
      id,
      data.nomorSpt,
      data.nama,
      data.nip,
      data.jabatan,
      data.tujuan,
      data.keperluan,
      data.tglBerangkat,
      data.tglKembali,
      data.keterangan || '-',
      new Date().toISOString()
    ]);

    return { success: true, message: 'SPT berhasil disimpan.', id: id };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getSPT()      { return _getSheetData(CONFIG.SHEETS.SPT); }
function deleteSPT(id) { return _deleteRowById(CONFIG.SHEETS.SPT, id); }

// ──────────────────────────────────────────────────────────
//  ARSIP — Folder mapping
// ──────────────────────────────────────────────────────────
var ARSIP_FOLDER_MAP = {
  'DUMAS'       : 'DUMAS',
  'LHP'         : 'Dokumen LHP',
  'MCSP KPK'    : 'MCSP KPK',
  'Dokumentasi' : 'Dokumentasi'
};

function saveArsip(data, fileData) {
  try {
    _validateRequired(data, ['namaFile', 'kategori']);
    if (!fileData || !fileData.content) throw new Error('File wajib diunggah.');

    var folderName = ARSIP_FOLDER_MAP[data.kategori] || 'Dokumentasi';
    var fileResult = _uploadToFolder(folderName, fileData);

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.ARSIP);
    var id    = _generateId();

    sheet.appendRow([
      id,
      data.namaFile,
      data.kategori,
      folderName,
      fileResult.url,
      fileResult.name,
      fileResult.id,
      data.deskripsi || '-',
      fileData.size || '-',
      new Date().toISOString()
    ]);

    return { success: true, message: 'Arsip berhasil diunggah.', id: id, fileUrl: fileResult.url };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function getArsip()      { return _getSheetData(CONFIG.SHEETS.ARSIP); }
function deleteArsip(id) { return _deleteRowById(CONFIG.SHEETS.ARSIP, id); }

// ──────────────────────────────────────────────────────────
//  USER MANAGEMENT
// ──────────────────────────────────────────────────────────
function getUsers() {
  try {
    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
    if (!sheet || sheet.getLastRow() < 2) return { success: true, data: [] };

    var data   = sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues();
    var result = data.map(function(row) {
      return { id: row[0], username: row[1], nama: row[3], role: row[4], created: row[5] };
    });

    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function addUser(data) {
  try {
    _validateRequired(data, ['username', 'password', 'nama']);

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);

    if (sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][1]).trim() === data.username.trim()) {
          return { success: false, message: 'Username sudah digunakan.' };
        }
      }
    }

    var id = _generateId();
    sheet.appendRow([
      id,
      data.username,
      _hashPassword(data.password),
      data.nama,
      data.role || 'ADMIN',
      new Date().toISOString()
    ]);

    return { success: true, message: 'Pengguna berhasil ditambahkan.' };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function deleteUser(id) {
  return _deleteRowById(CONFIG.SHEETS.USERS, id);
}

function changePassword(username, oldPassword, newPassword) {
  try {
    if (!username || !oldPassword || !newPassword) {
      return { success: false, message: 'Semua field wajib diisi.' };
    }

    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
    if (!sheet || sheet.getLastRow() < 2) return { success: false, message: 'Data pengguna tidak ditemukan.' };

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues();
    for (var i = 0; i < data.length; i++) {
      if (String(data[i][1]).trim() === username.trim() && data[i][2] === _hashPassword(oldPassword)) {
        sheet.getRange(i + 2, 3).setValue(_hashPassword(newPassword));
        return { success: true, message: 'Password berhasil diubah.' };
      }
    }
    return { success: false, message: 'Username atau password lama salah.' };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

// ──────────────────────────────────────────────────────────
//  HELPER FUNCTIONS
// ──────────────────────────────────────────────────────────
function _getSheetData(sheetName) {
  try {
    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() <= 1) return { success: true, data: [] };

    var values  = sheet.getDataRange().getValues();
    var headers = values[0];
    var result  = [];

    for (var i = 1; i < values.length; i++) {
      var obj = {};
      headers.forEach(function(h, j) {
        var val = values[i][j];
        // Format tanggal jika Date object
        obj[h] = (val instanceof Date) ? val.toISOString() : val;
      });
      result.push(obj);
    }

    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function _deleteRowById(sheetName, id) {
  try {
    var ss    = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return { success: false, message: 'Data tidak ditemukan.' };

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < data.length; i++) {
      if (String(data[i][0]) === String(id)) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Data berhasil dihapus.' };
      }
    }
    return { success: false, message: 'Data tidak ditemukan.' };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

function _validateRequired(data, fields) {
  fields.forEach(function(f) {
    if (!data[f] || String(data[f]).trim() === '') {
      throw new Error('Field "' + f + '" wajib diisi.');
    }
  });
}

function _generateId() {
  return 'ID' + new Date().getTime() + Math.floor(Math.random() * 9999);
}

function _hashPassword(password) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password + 'ARSIP_SALT_2024'
  );
  return digest.map(function(b) {
    return ('0' + (b & 0xff).toString(16)).slice(-2);
  }).join('');
}

// ──────────────────────────────────────────────────────────
//  SETUP: Jalankan ini SEKALI dari editor untuk set API Key
// ──────────────────────────────────────────────────────────
function setupApiKey() {
  var key = 'GANTI_DENGAN_API_KEY_RAHASIA_ANDA'; // ganti sebelum run
  PropertiesService.getScriptProperties().setProperty('API_KEY', key);
  Logger.log('API Key berhasil disimpan: ' + key);
}

// ──────────────────────────────────────────────────────────
//  TEST: Jalankan untuk cek koneksi Drive & Sheet
// ──────────────────────────────────────────────────────────
function testConnections() {
  try {
    // Test Drive
    var folder = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
    Logger.log('✅ Drive OK — Folder: ' + folder.getName());

    // Test Sheets
    var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    Logger.log('✅ Sheets OK — Spreadsheet: ' + ss.getName());

    // Test init
    var result = initSystem();
    Logger.log('✅ initSystem: ' + JSON.stringify(result));
  } catch (err) {
    Logger.log('❌ ERROR: ' + err.message);
  }
}
