'use client';

import { CategoryEditor } from './category-editor';
import { ContentEditor } from './content-editor';
import { SettingsEditor } from './settings-editor';
import { useCMSAdmin } from './use-cms-admin';

export default function CMSAdmin() {
  const {
    categories,
    items,
    settings,
    tab,
    setTab,
    categoryEditing,
    setCategoryEditing,
    editing,
    setEditing,
    image,
    setImage,
    logo,
    setLogo,
    busy,
    message,
    setMessage,
    run,
    saveCat,
    saveContent
  } = useCMSAdmin();

  return (
    <>
      <div className="admin-toolbar">
        {[
          ['category', 'Danh mục nữ'],
          ['content', 'Banner / Bộ sưu tập / Bài viết'],
          ['settings', 'Cài đặt'],
        ].map(([v, n]) => (
          <button
            key={v}
            onClick={() => {
              setTab(v);
              setMessage('');
            }}
          >
            {n}
          </button>
        ))}
      </div>

      {message && (
        <p role="status" className="admin-message">
          {message}
        </p>
      )}

      {tab === 'category' && (
        <CategoryEditor
          categories={categories}
          setCategoryEditing={setCategoryEditing}
          categoryEditing={categoryEditing}
          saveCat={saveCat}
          busy={busy}
        />
      )}

      {tab === 'content' && (
        <ContentEditor
          items={items}
          setEditing={setEditing}
          setImage={setImage}
          editing={editing}
          saveContent={saveContent}
          image={image}
          busy={busy}
        />
      )}

      {tab === 'settings' && settings && (
        <SettingsEditor logo={logo} setMessage={setMessage} run={run} settings={settings} setLogo={setLogo} busy={busy} />
      )}
    </>
  );
}
