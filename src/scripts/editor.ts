import { compressToWebP, formatBytes } from './webp-compress';
import type { SiteData, SectionKey } from '../lib/types';

type TableName = 'site_sections' | 'members' | 'moments' | 'jokes' | 'gallery' | 'videos';

interface FieldDef {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'image';
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
  folder?: 'members' | 'moments' | 'gallery' | 'sections' | 'videos';
  maxWidth?: number;
  pathField?: string;
  autoRemoveBg?: boolean;
}

const SECTION_FIELDS: Record<SectionKey, { title: string; fields: FieldDef[] }> = {
  hero: {
    title: 'Edit Bagian Awal (Hero)',
    fields: [
      { name: 'lead', label: 'Teks atas kecil', type: 'text', required: true, placeholder: 'Just' },
      { name: 'title', label: 'Judul utama', type: 'text', required: true, placeholder: 'Friend' },
      { name: 'pill', label: 'Teks tombol pill', type: 'text', required: true },
      { name: 'description', label: 'Deskripsi', type: 'textarea', required: true },
      { name: 'photo_url', label: 'Foto latar Hero (otomatis WebP)', type: 'image', folder: 'sections', maxWidth: 1600, pathField: 'photo_path' },
      { name: 'foregroundUrl', label: 'Foto depan Parallax (auto hapus background + WebP transparan)', type: 'image', folder: 'sections', maxWidth: 1200, pathField: 'foregroundPath', autoRemoveBg: true },
    ],
  },
  opening: {
    title: 'Edit Pembuka (Opening)',
    fields: [
      { name: 'line1', label: 'Baris 1', type: 'text', required: true },
      { name: 'line2', label: 'Baris 2', type: 'text', required: true },
      { name: 'line3', label: 'Baris 3', type: 'text', required: true },
    ],
  },
  visual: {
    title: 'Edit Bagian Visual',
    fields: [
      { name: 'alt', label: 'Deskripsi foto (alt)', type: 'text', required: true },
      { name: 'photo_url', label: 'Foto visual utama (otomatis WebP)', type: 'image', folder: 'sections', maxWidth: 1600, pathField: 'photo_path' },
    ],
  },
  middle: {
    title: 'Edit Jeda Tengah (Middle)',
    fields: [
      { name: 'leftText', label: 'Teks kiri', type: 'text', required: true },
      { name: 'rightText', label: 'Teks kanan', type: 'text', required: true },
    ],
  },
  late: {
    title: 'Edit Jeda Akhir (Late)',
    fields: [
      { name: 'line1', label: 'Baris 1', type: 'text', required: true },
      { name: 'line2', label: 'Baris 2 (outline)', type: 'text', required: true },
    ],
  },
  scroll_word: {
    title: 'Edit Bagian Bersama',
    fields: [
      { name: 'kicker', label: 'Kalimat pembuka', type: 'text', required: true },
      { name: 'title', label: 'Kata besar utama', type: 'text', required: true },
      { name: 'caption', label: 'Kalimat penutup', type: 'text', required: true },
    ],
  },
  closing: {
    title: 'Edit Penutup (Closing)',
    fields: [
      { name: 'headingLine1', label: 'Judul baris 1', type: 'text', required: true },
      { name: 'headingLine2', label: 'Judul baris 2', type: 'text', required: true },
      { name: 'body', label: 'Paragraf penutup', type: 'textarea', required: true },
      { name: 'signature', label: 'Tanda tangan', type: 'text', required: true },
      { name: 'primaryCta', label: 'Tombol utama', type: 'text', required: true },
      { name: 'secondaryCta', label: 'Tombol kedua', type: 'text', required: true },
      { name: 'photo_url', label: 'Foto latar penutup (otomatis WebP)', type: 'image', folder: 'sections', maxWidth: 1600, pathField: 'photo_path' },
    ],
  },
};

const TABLE_FIELDS: Record<Exclude<TableName, 'site_sections'>, { title: string; fields: FieldDef[] }> = {
  members: {
    title: 'Anggota',
    fields: [
      { name: 'name', label: 'Nama lengkap', type: 'text', required: true, maxLength: 80 },
      { name: 'nickname', label: 'Panggilan', type: 'text', required: true, maxLength: 60 },
      { name: 'fact', label: 'Fakta singkat (maks 120 karakter)', type: 'text', required: true, maxLength: 120 },
      { name: 'quote', label: 'Kutipan (maks 120 karakter)', type: 'textarea', required: true, maxLength: 120 },
      { name: 'photo_url', label: 'Foto anggota (otomatis WebP 400px)', type: 'image', required: true, folder: 'members', maxWidth: 400, pathField: 'photo_path' },
      { name: 'alt', label: 'Deskripsi foto (min 5 karakter)', type: 'text', required: true, maxLength: 160 },
      { name: 'sort_order', label: 'Urutan tampil', type: 'number', min: 1, max: 999 },
      { name: 'hidden', label: 'Sembunyikan dari website publik', type: 'checkbox' },
    ],
  },
  moments: {
    title: 'Momen (Perjalanan / Stack / Acak)',
    fields: [
      { name: 'title', label: 'Judul momen', type: 'text', required: true, maxLength: 120 },
      { name: 'date', label: 'Tanggal (YYYY atau YYYY-MM atau YYYY-MM-DD)', type: 'text', required: true, placeholder: '2024-08' },
      { name: 'date_label', label: 'Label tanggal di kartu', type: 'text', required: true, placeholder: 'ARSIP · 2024 / 08' },
      { name: 'story', label: 'Cerita (maks 600 karakter)', type: 'textarea', required: true, maxLength: 600 },
      { name: 'photo_url', label: 'Foto momen (otomatis WebP 1000px)', type: 'image', required: true, folder: 'moments', maxWidth: 1000, pathField: 'photo_path' },
      { name: 'alt', label: 'Deskripsi foto (min 5 karakter)', type: 'text', required: true, maxLength: 160 },
      { name: 'show_in_timeline', label: 'Tampilkan di bagian Perjalanan (Timeline)', type: 'checkbox' },
      { name: 'featured', label: 'Tampilkan di bagian Momen (Stack Cards)', type: 'checkbox' },
      { name: 'sort_order', label: 'Urutan tampil', type: 'number', min: 1, max: 999 },
      { name: 'hidden', label: 'Sembunyikan dari website publik', type: 'checkbox' },
    ],
  },
  jokes: {
    title: 'Catatan & Marquee',
    fields: [
      { name: 'quote', label: 'Catatan / inside joke (maks 80 karakter)', type: 'text', required: true, maxLength: 80 },
      { name: 'sort_order', label: 'Urutan tampil', type: 'number', min: 1, max: 999 },
      { name: 'hidden', label: 'Sembunyikan dari website publik', type: 'checkbox' },
    ],
  },
  gallery: {
    title: 'Galeri & Polaroid Hero',
    fields: [
      { name: 'photo_url', label: 'Foto galeri (otomatis WebP 1000px)', type: 'image', required: true, folder: 'gallery', maxWidth: 1000, pathField: 'photo_path' },
      { name: 'caption', label: 'Caption foto (maks 100 karakter)', type: 'text', required: true, maxLength: 100 },
      { name: 'alt', label: 'Deskripsi foto (min 5 karakter)', type: 'text', required: true, maxLength: 160 },
      { name: 'sort_order', label: 'Urutan tampil', type: 'number', min: 1, max: 999 },
      { name: 'rotation', label: 'Kemiringan (-5 sampai 5)', type: 'number', min: -5, max: 5, step: 0.5 },
      { name: 'hidden', label: 'Sembunyikan dari website publik', type: 'checkbox' },
    ],
  },
  videos: {
    title: 'Video (URL Eksternal)',
    fields: [
      { name: 'title', label: 'Judul video', type: 'text', required: true, maxLength: 120 },
      { name: 'mp4_url', label: 'URL video MP4 eksternal (https://... atau /video/...)', type: 'text', required: true, placeholder: 'https://cdn.example.com/video.mp4' },
      { name: 'webm_url', label: 'URL video WebM eksternal (opsional)', type: 'text', placeholder: 'https://cdn.example.com/video.webm' },
      { name: 'poster_url', label: 'Foto poster video (otomatis WebP 1000px)', type: 'image', required: true, folder: 'videos', maxWidth: 1000, pathField: 'poster_path' },
      { name: 'source_ready', label: 'Aktifkan pemutar video (uncheck jika hanya poster)', type: 'checkbox' },
      { name: 'hidden', label: 'Sembunyikan dari website publik', type: 'checkbox' },
    ],
  },
};

function initLoginForm(): void {
  const form = document.querySelector<HTMLFormElement>('#editLoginForm');
  const errorEl = document.querySelector<HTMLElement>('#editLoginError');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.textContent = '';
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const input = form.querySelector<HTMLInputElement>('input[name="password"]');
    if (!input) return;

    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: input.value }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (errorEl) errorEl.textContent = json.error ?? 'Login gagal.';
        return;
      }
      window.location.reload();
    } catch {
      if (errorEl) errorEl.textContent = 'Gagal terhubung ke server.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

function initEditorApp(): void {
  const dataNode = document.querySelector<HTMLScriptElement>('#editorData');
  const dialog = document.querySelector<HTMLDialogElement>('#crudDialog');
  const dialogTitle = document.querySelector<HTMLElement>('#crudDialogTitle');
  const dialogForm = document.querySelector<HTMLFormElement>('#crudDialogForm');
  const dialogFields = document.querySelector<HTMLElement>('#crudDialogFields');
  const dialogError = document.querySelector<HTMLElement>('#crudDialogError');
  const dialogSave = document.querySelector<HTMLButtonElement>('#crudDialogSave');
  if (!dataNode || !dialog || !dialogTitle || !dialogForm || !dialogFields || !dialogError || !dialogSave) {
    return;
  }

  const state = JSON.parse(dataNode.textContent || '{}') as SiteData;

  let activeMode: {
    table: TableName;
    id?: number | string;
    sectionKey?: SectionKey;
    initial: Record<string, unknown>;
    fields: FieldDef[];
    pendingUpload?: Promise<void>;
  } | null = null;

  document.querySelector<HTMLButtonElement>('#editLogoutBtn')?.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => dialog.close());
  });

  function openEditor(
    title: string,
    table: TableName,
    fields: FieldDef[],
    initial: Record<string, unknown>,
    opts: { id?: number | string; sectionKey?: SectionKey } = {},
  ): void {
    activeMode = { table, fields, initial: { ...initial }, id: opts.id, sectionKey: opts.sectionKey };
    dialogTitle!.textContent = title;
    dialogError!.textContent = '';
    dialogFields!.replaceChildren();

    for (const field of fields) {
      const row = document.createElement('div');
      row.className = 'edit-form-row';

      if (field.type === 'checkbox') {
        const label = document.createElement('label');
        label.className = 'edit-checkbox';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = field.name;
        input.checked = Boolean(initial[field.name]);
        label.append(input, document.createTextNode(field.label));
        row.append(label);
        dialogFields!.append(row);
        continue;
      }

      const label = document.createElement('label');
      label.textContent = field.label;
      label.htmlFor = `field-${field.name}`;
      row.append(label);

      if (field.type === 'image') {
        const box = document.createElement('div');
        box.className = 'edit-upload-box';

        const preview = document.createElement('img');
        preview.className = field.autoRemoveBg
          ? 'edit-upload-preview edit-upload-preview--cutout'
          : 'edit-upload-preview';
        const currentUrl = String(initial[field.name] ?? '');
        if (currentUrl) preview.src = currentUrl;
        else preview.hidden = true;

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.id = `field-${field.name}`;

        let removeBgToggle: HTMLInputElement | null = null;
        if (field.autoRemoveBg) {
          const toggleLabel = document.createElement('label');
          toggleLabel.className = 'edit-checkbox';
          removeBgToggle = document.createElement('input');
          removeBgToggle.type = 'checkbox';
          removeBgToggle.checked = true;
          toggleLabel.append(removeBgToggle, document.createTextNode('Hapus background otomatis (AI di browser)'));
          box.append(toggleLabel);
        }

        const meta = document.createElement('p');
        meta.className = 'edit-upload-meta';
        meta.textContent = currentUrl
          ? 'Foto siap. Pilih file baru untuk ganti (otomatis WebP).'
          : field.autoRemoveBg
            ? 'Pilih foto subjek (background otomatis dihapus lalu disimpan sebagai WebP transparan).'
            : 'Pilih foto (akan otomatis dikompres ke WebP).';

        const urlInput = document.createElement('input');
        urlInput.type = 'hidden';
        urlInput.name = field.name;
        urlInput.value = currentUrl;

        const pathField = field.pathField ?? 'photo_path';
        const pathInput = document.createElement('input');
        pathInput.type = 'hidden';
        pathInput.name = pathField;
        pathInput.value = String(initial[pathField] ?? '');

        fileInput.addEventListener('change', async () => {
          const picked = fileInput.files?.[0];
          if (!picked) return;
          dialogError!.textContent = '';
          dialogSave!.disabled = true;

          try {
            let sourceFile = picked;
            if (field.autoRemoveBg && removeBgToggle?.checked) {
              meta.textContent = 'Menghapus background otomatis (unduh model AI pertama kali mungkin 10–20 detik)...';
              const { removeBackground } = await import('@imgly/background-removal');
              const cutoutBlob = await removeBackground(picked);
              sourceFile = new File([cutoutBlob], picked.name.replace(/\.[^.]+$/, '.png'), { type: 'image/png' });
            }

            meta.textContent = 'Mengompres ke WebP...';
            const compressed = await compressToWebP(sourceFile, field.maxWidth ?? 1000, field.autoRemoveBg ? 0.84 : 0.8);
            preview.src = URL.createObjectURL(compressed.file);
            preview.hidden = false;
            meta.textContent = `WebP siap (${formatBytes(picked.size)} -> ${formatBytes(compressed.webpBytes)}, ${compressed.width}x${compressed.height}). Mengunggah...`;

            const formData = new FormData();
            formData.append('file', compressed.file);
            formData.append('folder', field.folder ?? 'gallery');
            if (pathInput.value) formData.append('oldPath', pathInput.value);

            const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
            const uploadJson = (await uploadRes.json()) as { url?: string; path?: string; error?: string };
            if (!uploadRes.ok || !uploadJson.url || !uploadJson.path) {
              throw new Error(uploadJson.error ?? 'Upload gagal.');
            }
            urlInput.value = uploadJson.url;
            pathInput.value = uploadJson.path;
            meta.textContent = `Terunggah WebP: ${formatBytes(picked.size)} -> ${formatBytes(compressed.webpBytes)}`;
          } catch (error) {
            meta.textContent = '';
            dialogError!.textContent = error instanceof Error ? error.message : 'Gagal memproses foto.';
          } finally {
            dialogSave!.disabled = false;
          }
        });

        box.append(preview, fileInput, meta, urlInput, pathInput);

        if (field.autoRemoveBg) {
          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'edit-btn edit-btn--sm edit-btn--danger';
          clearBtn.textContent = 'Kosongkan foto depan';
          clearBtn.addEventListener('click', () => {
            urlInput.value = '';
            pathInput.value = '';
            preview.hidden = true;
            preview.removeAttribute('src');
            meta.textContent = 'Foto depan dikosongkan. Klik Simpan untuk menerapkan.';
          });
          box.append(clearBtn);
        }

        row.append(box);
        dialogFields!.append(row);
        continue;
      }

      if (field.type === 'textarea') {
        const area = document.createElement('textarea');
        area.className = 'edit-textarea';
        area.id = `field-${field.name}`;
        area.name = field.name;
        area.value = String(initial[field.name] ?? '');
        if (field.required) area.required = true;
        if (field.maxLength) area.maxLength = field.maxLength;
        if (field.placeholder) area.placeholder = field.placeholder;
        row.append(area);
        dialogFields!.append(row);
        continue;
      }

      const input = document.createElement('input');
      input.className = 'edit-input';
      input.id = `field-${field.name}`;
      input.name = field.name;
      input.type = field.type === 'number' ? 'number' : 'text';
      input.value = initial[field.name] !== undefined && initial[field.name] !== null ? String(initial[field.name]) : '';
      if (field.required) input.required = true;
      if (field.maxLength) input.maxLength = field.maxLength;
      if (field.placeholder) input.placeholder = field.placeholder;
      if (field.min !== undefined) input.min = String(field.min);
      if (field.max !== undefined) input.max = String(field.max);
      if (field.step !== undefined) input.step = String(field.step);
      row.append(input);
      dialogFields!.append(row);
    }

    dialog!.showModal();
  }

  dialogForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!activeMode) return;
    dialogError.textContent = '';
    dialogSave.disabled = true;

    try {
      const fd = new FormData(dialogForm);
      let payload: Record<string, unknown>;

      if (activeMode.table === 'site_sections' && activeMode.sectionKey) {
        const content: Record<string, string> = {};
        let photoUrl: string | null = null;
        let photoPath: string | null = null;
        for (const field of activeMode.fields) {
          if (field.name === 'photo_url') {
            photoUrl = String(fd.get('photo_url') ?? '').trim() || null;
            photoPath = String(fd.get('photo_path') ?? '').trim() || null;
          } else if (field.type === 'image') {
            const pathField = field.pathField ?? 'photo_path';
            content[field.name] = String(fd.get(field.name) ?? '').trim();
            content[pathField] = String(fd.get(pathField) ?? '').trim();
          } else {
            content[field.name] = String(fd.get(field.name) ?? '');
          }
        }
        payload = {
          section_key: activeMode.sectionKey,
          content,
          photo_url: photoUrl,
          photo_path: photoPath,
        };
      } else {
        payload = { consent: true };
        for (const field of activeMode.fields) {
          if (field.type === 'checkbox') {
            payload[field.name] = fd.get(field.name) === 'on';
          } else if (field.type === 'number') {
            payload[field.name] = Number(fd.get(field.name) || (field.min ?? 1));
          } else if (field.type === 'image') {
            const pathField = field.pathField ?? 'photo_path';
            payload[field.name] = String(fd.get(field.name) ?? '').trim();
            payload[pathField] = String(fd.get(pathField) ?? '').trim() || null;
          } else {
            payload[field.name] = String(fd.get(field.name) ?? '').trim();
          }
        }
      }

      const isUpdate = activeMode.table === 'site_sections' || activeMode.id !== undefined;
      const res = await fetch('/api/content', {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table: activeMode.table,
          id: activeMode.id,
          data: payload,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        dialogError.textContent = json.error ?? 'Gagal menyimpan data.';
        return;
      }
      dialog.close();
      window.location.reload();
    } catch {
      dialogError.textContent = 'Terjadi kesalahan jaringan saat menyimpan.';
    } finally {
      dialogSave.disabled = false;
    }
  });

  // Tombol edit section statis
  document.querySelectorAll<HTMLButtonElement>('[data-edit-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.editSection as SectionKey;
      const cfg = SECTION_FIELDS[key];
      if (!cfg) return;
      const current = state.sections[key] as unknown as Record<string, unknown>;
      openEditor(
        cfg.title,
        'site_sections',
        cfg.fields,
        {
          ...current,
          photo_url: current.photoUrl ?? '',
          photo_path: current.photoPath ?? '',
        },
        { sectionKey: key },
      );
    });
  });

  // Tombol tambah item koleksi
  document.querySelectorAll<HTMLButtonElement>('[data-add-table]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const table = btn.dataset.addTable as Exclude<TableName, 'site_sections'>;
      const cfg = TABLE_FIELDS[table];
      if (!cfg) return;
      const nextOrder =
        table === 'members' ? state.members.length + 1 :
        table === 'moments' ? state.moments.length + 1 :
        table === 'jokes' ? state.jokes.length + 1 :
        table === 'gallery' ? state.gallery.length + 1 : 1;

      const defaults: Record<string, unknown> = {
        sort_order: nextOrder,
        hidden: false,
        rotation: 0,
        show_in_timeline: true,
        featured: true,
        source_ready: true,
        date: new Date().toISOString().slice(0, 7),
        date_label: `ARSIP · ${new Date().getFullYear()} / ${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      };
      openEditor(`Tambah ${cfg.title}`, table, cfg.fields, defaults);
    });
  });

  // Tombol edit item koleksi
  document.querySelectorAll<HTMLButtonElement>('[data-edit-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const table = btn.dataset.table as Exclude<TableName, 'site_sections'>;
      const id = btn.dataset.id;
      const cfg = TABLE_FIELDS[table];
      if (!cfg || !id) return;

      const list = state[table] as unknown as Array<Record<string, unknown>>;
      const found = list.find((item) => String(item.id) === String(id));
      if (!found) return;

      const mapped: Record<string, unknown> = {
        ...found,
        photo_url: found.photoUrl ?? '',
        photo_path: found.photoPath ?? '',
        poster_url: found.posterUrl ?? '',
        poster_path: found.posterPath ?? '',
        mp4_url: found.mp4Url ?? '',
        webm_url: found.webmUrl ?? '',
        date_label: found.dateLabel ?? '',
        show_in_timeline: found.showInTimeline ?? false,
        sort_order: found.sortOrder ?? 1,
        source_ready: found.sourceReady ?? true,
      };
      openEditor(`Edit ${cfg.title}`, table, cfg.fields, mapped, { id: found.id as number });
    });
  });

  // Tombol toggle hidden
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-hidden]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const table = btn.dataset.table;
      const id = btn.dataset.id;
      const nextHidden = btn.dataset.nextHidden === 'true';
      btn.disabled = true;
      const res = await fetch('/api/content', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, id, data: { hidden: nextHidden } }),
      });
      if (res.ok) window.location.reload();
      else {
        const json = (await res.json()) as { error?: string };
        alert(json.error ?? 'Gagal mengubah status tampil.');
        btn.disabled = false;
      }
    });
  });

  // Tombol hapus item
  document.querySelectorAll<HTMLButtonElement>('[data-delete-item]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const table = btn.dataset.table;
      const id = btn.dataset.id;
      const label = btn.dataset.label ?? 'item ini';
      if (!window.confirm(`Hapus "${label}" secara permanen? Foto terkait di Storage juga akan dihapus.`)) {
        return;
      }
      btn.disabled = true;
      const res = await fetch('/api/content', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, id }),
      });
      if (res.ok) window.location.reload();
      else {
        const json = (await res.json()) as { error?: string };
        alert(json.error ?? 'Gagal menghapus item.');
        btn.disabled = false;
      }
    });
  });
}

initLoginForm();
initEditorApp();
