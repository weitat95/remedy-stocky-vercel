import React from 'react';
import { Modal, Icon } from '@shopify/polaris';
import { ImageIcon } from '@shopify/polaris-icons';
import { taskPhotoUrl } from '../../api/tasks.js';

// 72×72 thumbnail (mockup: 8 px corners, 1 px border, cover, lazy). No photo = same-size grey placeholder so rows
// stay aligned. Click opens the photo large via onOpen.
const BOX = { width: 72, height: 72, flexShrink: 0, borderRadius: 8, border: '1px solid var(--p-color-border)', boxSizing: 'border-box' };

export function PhotoThumb({ task, onOpen }) {
  if (!task.hasPhoto || task.virtual) {
    return (
      <div aria-hidden="true" style={{ ...BOX, background: 'var(--p-color-bg-surface-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon source={ImageIcon} tone="subdued" />
      </div>
    );
  }
  return (
    <button
      type="button" onClick={() => onOpen(task)} aria-label={`View photo for ${task.title}`}
      style={{ ...BOX, padding: 0, overflow: 'hidden', cursor: 'zoom-in', background: 'var(--p-color-bg-surface-secondary)' }}
    >
      <img src={taskPhotoUrl(task, 'thumb')} alt="" loading="lazy" width={72} height={72} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </button>
  );
}

// Full photo: fits the screen and keeps its shape. Modal handles Esc, backdrop click and the close button.
export function PhotoLightbox({ task, onClose }) {
  return (
    <Modal open={!!task} onClose={onClose} title={task?.title || 'Photo'} secondaryActions={[{ content: 'Close', onAction: onClose }]}>
      <Modal.Section>
        {task && (
          <img
            src={taskPhotoUrl(task, 'full')} alt={task.title}
            style={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', margin: '0 auto', borderRadius: 8 }}
          />
        )}
      </Modal.Section>
    </Modal>
  );
}
