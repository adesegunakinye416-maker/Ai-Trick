import React from 'react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import { ImageCropModal } from '../ImageCropModal';
import { FloatingAdminPencil } from './FloatingAdminPencil';
import { MediaInspectorModal } from './MediaInspectorModal';
import { VisualEditorDock } from './VisualEditorDock';

export const VisualEditorOverlayHost: React.FC = () => {
  const ve = useOptionalVisualEditor();

  if (!ve || !ve.isAdminEligible) {
    return null;
  }

  return (
    <>
      <FloatingAdminPencil />
      <VisualEditorDock />
      <MediaInspectorModal />
      {ve.cropTarget && (
        <ImageCropModal
          title={ve.cropTarget.title}
          imageUrl={ve.cropTarget.imageUrl}
          defaultAspect={ve.cropTarget.defaultAspect}
          onClose={ve.closeCropModal}
          onApplyCloudinaryCrop={async (nextCroppedUrl, cropMeta) => {
            ve.cropTarget?.applyCroppedUrl(nextCroppedUrl, cropMeta);
            return { ok: true };
          }}
          onUploadCroppedFile={ve.cropTarget.uploadCroppedFile}
        />
      )}
    </>
  );
};

export default VisualEditorOverlayHost;
