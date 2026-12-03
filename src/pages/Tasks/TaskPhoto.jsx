import React, { useEffect, useState } from 'react';
import { Modal, Icon, Button, InlineStack, Text, BlockStack } from '@shopify/polaris';
import { ImageIcon } from '@shopify/polaris-icons';
import { taskPhotoUrl } from '../../api/tasks.js';

// 72×72 thumbnail (mockup: 8 px corners, 1 px border, cover, lazy) of the first photo, with a "+N" badge when there
// are more. No photo = same-size grey placeholder so rows stay aligned. Click opens the photos large via onOpen(task, index).
const BOX = { width: 72, height: 72, flexShrink: 0, borderRadius: 8, border: '1px solid var(--p-color-border)', boxSizing: 'border-box' };

export function PhotoThumb({ task, index = 0, onOpen, size = 72, showMore = true }) {
  const box = { ...BOX, width: size, height: size };
  if (!task.hasPhoto) {
    return (
      <div aria-hidden="true" style={{ ...box, background: 'var(--p-color-bg-surface-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon source={ImageIcon} tone="subdued" />
      </div>
    );
  }
  const extra = showMore ? task.imageKeys.length - 1 : 0;
  return (
    <button
      type="button" onClick={() => onOpen(task, index)}
      aria-label={`View photo ${index + 1} of ${task.imageKeys.length} for ${task.title}`}
      style={{ ...box, padding: 0, overflow: 'hidden', cursor: 'zoom-in', position: 'relative', background: 'var(--p-color-bg-surface-secondary)' }}
    >
      <img src={taskPhotoUrl(task, 'thumb', index)} alt="" loading="lazy" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {extra > 0 && (
        <span style={{ position: 'absolute', right: 4, bottom: 4, background: 'rgba(0,0,0,0.65)', color: '#fff', borderRadius: 999, padding: '0 6px', fontSize: 12, lineHeight: '18px', fontWeight: 600 }}>
          +{extra}
        </span>
      )}
    </button>
  );
}

// Every photo of a task as a row of small thumbnails (task detail).
export function PhotoStrip({ task, onOpen }) {
  if (!task.hasPhoto) return null;
  return (
    <InlineStack gap="200">
      {task.imageKeys.map((k, i) => <PhotoThumb key={k} task={task} index={i} onOpen={onOpen} size={72} showMore={false} />)}
    </InlineStack>
  );
}

// Full photo: fits the screen and keeps its shape; previous / next when there are several. The Modal handles
// Esc, backdrop click and the close button.
export function PhotoLightbox({ task, index = 0, onClose }) {
  const [i, setI] = useState(index);
  useEffect(() => { setI(index); }, [task, index]);
  const n = task?.imageKeys?.length || 0;
  return (
    <Modal open={!!task} onClose={onClose} title={task?.title || 'Photo'} secondaryActions={[{ content: 'Close', onAction: onClose }]}>
      <Modal.Section>
        {task && n > 0 && (
          <BlockStack gap="300">
            <img
              src={taskPhotoUrl(task, 'full', i)} alt={`${task.title} (photo ${i + 1} of ${n})`}
              style={{ display: 'block', maxWidth: '100%', maxHeight: '65vh', margin: '0 auto', borderRadius: 8 }}
            />
            {n > 1 && (
              <InlineStack gap="300" align="center" blockAlign="center">
                <Button onClick={() => setI((i - 1 + n) % n)} accessibilityLabel="Previous photo">Previous</Button>
                <Text as="span" tone="subdued">{i + 1} / {n}</Text>
                <Button onClick={() => setI((i + 1) % n)} accessibilityLabel="Next photo">Next</Button>
              </InlineStack>
            )}
          </BlockStack>
        )}
      </Modal.Section>
    </Modal>
  );
}
