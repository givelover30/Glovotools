import { useState, useRef, useCallback } from 'react';
import { CalculatorMeta } from '../../types.ts';

interface HoverState {
  tool: CalculatorMeta;
  anchorRect: DOMRect;
  categoryLabel: string;
}

export function useToolHoverPreview() {
  const [hoverPreviewState, setHoverPreviewState] = useState<HoverState | null>(null);
  const leaveTimerRef = useRef<any>(null);
  const isInsideModalRef = useRef(false);

  const handleCardHoverEnter = useCallback((tool: CalculatorMeta, rect: DOMRect, categoryLabel: string) => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHoverPreviewState({ tool, anchorRect: rect, categoryLabel });
  }, []);

  const handleCardHoverLeave = useCallback(() => {
    leaveTimerRef.current = setTimeout(() => {
      if (!isInsideModalRef.current) {
        setHoverPreviewState(null);
      }
    }, 200);
  }, []);

  const handleModalMouseEnter = useCallback(() => {
    isInsideModalRef.current = true;
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const handleModalMouseLeave = useCallback(() => {
    isInsideModalRef.current = false;
    setHoverPreviewState(null);
  }, []);

  const closePreview = useCallback(() => {
    setHoverPreviewState(null);
  }, []);

  return {
    hoverPreviewState,
    handleCardHoverEnter,
    handleCardHoverLeave,
    handleModalMouseEnter,
    handleModalMouseLeave,
    closePreview
  };
}
