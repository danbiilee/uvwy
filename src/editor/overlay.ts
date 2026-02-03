type ResizeDirection = 'tl' | 'tr' | 'bl' | 'br' | null;

class EditorOverlay {
  private container: HTMLElement | null = null;
  private header: HTMLElement | null = null;
  private collapseBtn: HTMLElement | null = null;
  private isVisible = true;
  private isCollapsed = false;
  private isDragging = false;
  private isResizing = false;
  private resizeDirection: ResizeDirection = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private initialLeft = 0;
  private initialTop = 0;
  private initialWidth = 0;
  private initialHeight = 0;
  private minWidth = 300;
  private minHeight = 200;

  init(container: HTMLElement): void {
    this.container = container;
    this.header = document.getElementById('editor-header');
    this.collapseBtn = document.getElementById('collapse-btn');
    this.setupKeyboardShortcuts();
    this.setupDrag();
    this.setupResize();
    this.setupCollapse();
    this.setupFocusTracking();
  }

  private setupKeyboardShortcuts(): void {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        this.toggle();
      }

      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });
  }

  private setupDrag(): void {
    if (!this.header || !this.container) return;

    this.header.addEventListener('mousedown', this.onDragStart);
    document.addEventListener('mousemove', this.onDragMove);
    document.addEventListener('mouseup', this.onDragEnd);

    this.header.addEventListener('touchstart', this.onTouchStart, { passive: false });
    document.addEventListener('touchmove', this.onTouchMove, { passive: false });
    document.addEventListener('touchend', this.onDragEnd);
  }

  private onDragStart = (e: MouseEvent): void => {
    if (!this.container) return;

    // Don't start drag if clicking on interactive elements
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;

    const rect = this.container.getBoundingClientRect();
    this.initialLeft = rect.left;
    this.initialTop = rect.top;

    this.container.classList.add('dragging');
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (!this.container || e.touches.length !== 1) return;

    const touch = e.touches[0];
    this.isDragging = true;
    this.dragStartX = touch.clientX;
    this.dragStartY = touch.clientY;

    const rect = this.container.getBoundingClientRect();
    this.initialLeft = rect.left;
    this.initialTop = rect.top;

    this.container.classList.add('dragging');
  };

  private onDragMove = (e: MouseEvent): void => {
    if (!this.isDragging || !this.container) return;

    const deltaX = e.clientX - this.dragStartX;
    const deltaY = e.clientY - this.dragStartY;

    this.updatePosition(deltaX, deltaY);
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (!this.isDragging || !this.container || e.touches.length !== 1) return;

    e.preventDefault();
    const touch = e.touches[0];
    const deltaX = touch.clientX - this.dragStartX;
    const deltaY = touch.clientY - this.dragStartY;

    this.updatePosition(deltaX, deltaY);
  };

  private updatePosition(deltaX: number, deltaY: number): void {
    if (!this.container) return;

    const rect = this.container.getBoundingClientRect();
    const initialRight = window.innerWidth - this.initialLeft - rect.width;

    let newRight = initialRight - deltaX;
    let newTop = this.initialTop + deltaY;

    const maxRight = window.innerWidth - rect.width;
    const maxTop = window.innerHeight - rect.height;

    newRight = Math.max(0, Math.min(newRight, maxRight));
    newTop = Math.max(0, Math.min(newTop, maxTop));

    this.container.style.right = `${newRight}px`;
    this.container.style.left = 'auto';
    this.container.style.top = `${newTop}px`;
  }

  private onDragEnd = (): void => {
    if (!this.isDragging) return;

    this.isDragging = false;
    this.container?.classList.remove('dragging');
  };

  private setupResize(): void {
    if (!this.container) return;

    const handles = this.container.querySelectorAll('.resize-handle');
    handles.forEach((handle) => {
      handle.addEventListener('mousedown', this.onResizeStart as EventListener);
      handle.addEventListener('touchstart', this.onResizeTouchStart as EventListener, { passive: false });
    });

    document.addEventListener('mousemove', this.onResizeMove);
    document.addEventListener('mouseup', this.onResizeEnd);
    document.addEventListener('touchmove', this.onResizeTouchMove, { passive: false });
    document.addEventListener('touchend', this.onResizeEnd);
  }

  private onResizeStart = (e: MouseEvent): void => {
    if (!this.container || this.isCollapsed) return;

    const target = e.target as HTMLElement;
    const direction = target.dataset.resize as ResizeDirection;
    if (!direction) return;

    e.preventDefault();
    e.stopPropagation();

    this.isResizing = true;
    this.resizeDirection = direction;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;

    const rect = this.container.getBoundingClientRect();
    this.initialLeft = rect.left;
    this.initialTop = rect.top;
    this.initialWidth = rect.width;
    this.initialHeight = rect.height;

    this.container.classList.add('resizing');
  };

  private onResizeTouchStart = (e: TouchEvent): void => {
    if (!this.container || this.isCollapsed || e.touches.length !== 1) return;

    const target = e.target as HTMLElement;
    const direction = target.dataset.resize as ResizeDirection;
    if (!direction) return;

    e.preventDefault();
    const touch = e.touches[0];

    this.isResizing = true;
    this.resizeDirection = direction;
    this.dragStartX = touch.clientX;
    this.dragStartY = touch.clientY;

    const rect = this.container.getBoundingClientRect();
    this.initialLeft = rect.left;
    this.initialTop = rect.top;
    this.initialWidth = rect.width;
    this.initialHeight = rect.height;

    this.container.classList.add('resizing');
  };

  private onResizeMove = (e: MouseEvent): void => {
    if (!this.isResizing || !this.container) return;

    const deltaX = e.clientX - this.dragStartX;
    const deltaY = e.clientY - this.dragStartY;

    this.updateSize(deltaX, deltaY);
  };

  private onResizeTouchMove = (e: TouchEvent): void => {
    if (!this.isResizing || !this.container || e.touches.length !== 1) return;

    e.preventDefault();
    const touch = e.touches[0];
    const deltaX = touch.clientX - this.dragStartX;
    const deltaY = touch.clientY - this.dragStartY;

    this.updateSize(deltaX, deltaY);
  };

  private updateSize(deltaX: number, deltaY: number): void {
    if (!this.container || !this.resizeDirection) return;

    let newWidth = this.initialWidth;
    let newHeight = this.initialHeight;
    const initialRight = window.innerWidth - this.initialLeft - this.initialWidth;
    let newRight = initialRight;
    let newTop = this.initialTop;

    const dir = this.resizeDirection;

    // Right side corners (tr, br): expand right decreases right value
    if (dir === 'br' || dir === 'tr') {
      newRight = initialRight - deltaX;
    } else {
      // Left side corners (tl, bl): expand left increases width
      newWidth = this.initialWidth - deltaX;
    }

    if (dir === 'br' || dir === 'bl') {
      newHeight = this.initialHeight + deltaY;
    } else {
      newHeight = this.initialHeight - deltaY;
      newTop = this.initialTop + deltaY;
    }

    // For right-side corners, calculate width from right position change
    if (dir === 'br' || dir === 'tr') {
      newWidth = this.initialWidth + (initialRight - newRight);
    }

    if (newWidth < this.minWidth) {
      newWidth = this.minWidth;
      if (dir === 'tl' || dir === 'bl') {
        // Left corners: width constrained, don't adjust
      } else {
        // Right corners: adjust right position
        newRight = initialRight - (this.minWidth - this.initialWidth);
      }
    }

    if (newHeight < this.minHeight) {
      if (dir === 'tl' || dir === 'tr') {
        newTop = this.initialTop + this.initialHeight - this.minHeight;
      }
      newHeight = this.minHeight;
    }

    const maxBottom = window.innerHeight - 20;

    if (newRight < 0) {
      newWidth += newRight;
      newRight = 0;
    }
    if (newTop < 0) {
      newHeight += newTop;
      newTop = 0;
    }
    // Check left boundary
    const newLeft = window.innerWidth - newRight - newWidth;
    if (newLeft < 0) {
      newWidth += newLeft;
    }
    if (newTop + newHeight > maxBottom) {
      newHeight = maxBottom - newTop;
    }

    this.container.style.right = `${newRight}px`;
    this.container.style.left = 'auto';
    this.container.style.top = `${newTop}px`;
    this.container.style.width = `${newWidth}px`;
    this.container.style.height = `${newHeight}px`;
  }

  private onResizeEnd = (): void => {
    if (!this.isResizing) return;

    this.isResizing = false;
    this.resizeDirection = null;
    this.container?.classList.remove('resizing');
  };

  private setupCollapse(): void {
    if (!this.collapseBtn) return;

    this.collapseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCollapse();
    });
  }

  toggleCollapse(): void {
    if (!this.container) return;

    this.isCollapsed = !this.isCollapsed;
    this.container.classList.toggle('collapsed', this.isCollapsed);
  }

  expand(): void {
    if (!this.container || !this.isCollapsed) return;

    this.isCollapsed = false;
    this.container.classList.remove('collapsed');
  }

  collapse(): void {
    if (!this.container || this.isCollapsed) return;

    this.isCollapsed = true;
    this.container.classList.add('collapsed');
  }

  isEditorCollapsed(): boolean {
    return this.isCollapsed;
  }

  private setupFocusTracking(): void {
    if (!this.container) return;

    this.container.addEventListener('mousedown', () => {
      this.activate();
    });

    document.addEventListener('mousedown', (e) => {
      if (!this.container?.contains(e.target as Node)) {
        this.deactivate();
      }
    });
  }

  private activate(): void {
    this.container?.classList.remove('inactive');
  }

  private deactivate(): void {
    this.container?.classList.add('inactive');
  }

  show(): void {
    if (!this.container) return;
    this.container.classList.remove('hidden');
    this.isVisible = true;
  }

  hide(): void {
    if (!this.container) return;
    this.container.classList.add('hidden');
    this.isVisible = false;
  }

  toggle(): void {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  getVisibility(): boolean {
    return this.isVisible;
  }
}

export const editorOverlay = new EditorOverlay();
