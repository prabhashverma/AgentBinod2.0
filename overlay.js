// AI Agent Overlay Utilities
class OverlayManager {
  constructor() {
    this.overlay = null;
    this.tooltips = new Map();
    this.notifications = new Set();
    this.confirmations = new Set();
  }

  initialize() {
    this.createOverlay();
    this.bindEvents();
  }

  createOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.id = 'ai-agent-overlay';
    this.overlay.className = 'ai-agent-overlay';
    document.body.appendChild(this.overlay);
  }

  bindEvents() {
    // Handle escape key to close overlays
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.clearAllOverlays();
      }
    });

    // Handle clicks to close tooltips
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.ai-agent-highlight') && 
          !event.target.closest('.ai-agent-tooltip')) {
        this.clearTooltips();
      }
    });
  }

  highlightElement(element, options = {}) {
    const highlight = document.createElement('div');
    highlight.className = 'ai-agent-highlight';
    
    // Apply custom classes
    if (options.selected) highlight.classList.add('selected');
    if (options.dangerous) highlight.classList.add('dangerous');
    
    const rect = element.getBoundingClientRect();
    highlight.style.top = `${rect.top + window.scrollY}px`;
    highlight.style.left = `${rect.left + window.scrollX}px`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    
    this.overlay.appendChild(highlight);
    
    // Add tooltip if specified
    if (options.tooltip) {
      this.addTooltip(highlight, options.tooltip);
    }
    
    return highlight;
  }

  addTooltip(element, text) {
    const tooltip = document.createElement('div');
    tooltip.className = 'ai-agent-tooltip';
    tooltip.textContent = text;
    
    // Position tooltip
    const rect = element.getBoundingClientRect();
    tooltip.style.top = `${rect.top - 10}px`;
    tooltip.style.left = `${rect.left + rect.width / 2}px`;
    tooltip.style.transform = 'translateX(-50%)';
    
    document.body.appendChild(tooltip);
    this.tooltips.set(element, tooltip);
  }

  clearHighlights() {
    const highlights = this.overlay.querySelectorAll('.ai-agent-highlight');
    highlights.forEach(highlight => highlight.remove());
    this.clearTooltips();
  }

  clearTooltips() {
    this.tooltips.forEach(tooltip => tooltip.remove());
    this.tooltips.clear();
  }

  showNotification(message, type = 'info', duration = 5000) {
    const notification = document.createElement('div');
    notification.className = `ai-agent-notification ${type}`;
    notification.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <div class="notification-icon">
          ${this.getNotificationIcon(type)}
        </div>
        <div>${message}</div>
      </div>
    `;
    
    document.body.appendChild(notification);
    this.notifications.add(notification);
    
    // Auto-remove after duration
    setTimeout(() => {
      this.removeNotification(notification);
    }, duration);
    
    return notification;
  }

  removeNotification(notification) {
    if (notification && notification.parentNode) {
      notification.style.animation = 'slide-out 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
        this.notifications.delete(notification);
      }, 300);
    }
  }

  clearNotifications() {
    this.notifications.forEach(notification => {
      this.removeNotification(notification);
    });
  }

  showConfirmation(message, options = {}) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'ai-agent-confirmation-backdrop';
      
      const confirmation = document.createElement('div');
      confirmation.className = 'ai-agent-confirmation';
      confirmation.innerHTML = `
        <h3>${options.title || 'Confirm Action'}</h3>
        <p>${message}</p>
        <div class="ai-agent-confirmation-buttons">
          <button class="ai-agent-confirmation-button approve">Approve</button>
          <button class="ai-agent-confirmation-button reject">Reject</button>
          ${options.showCancel ? '<button class="ai-agent-confirmation-button cancel">Cancel</button>' : ''}
        </div>
      `;
      
      backdrop.appendChild(confirmation);
      document.body.appendChild(backdrop);
      
      this.confirmations.add(backdrop);
      
      // Handle button clicks
      confirmation.addEventListener('click', (event) => {
        if (event.target.classList.contains('approve')) {
          this.removeConfirmation(backdrop);
          resolve('approve');
        } else if (event.target.classList.contains('reject')) {
          this.removeConfirmation(backdrop);
          resolve('reject');
        } else if (event.target.classList.contains('cancel')) {
          this.removeConfirmation(backdrop);
          resolve('cancel');
        }
      });
      
      // Handle backdrop click
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop && options.allowBackdropClose !== false) {
          this.removeConfirmation(backdrop);
          resolve('cancel');
        }
      });
    });
  }

  removeConfirmation(confirmation) {
    if (confirmation && confirmation.parentNode) {
      confirmation.style.animation = 'fade-out 0.3s ease';
      setTimeout(() => {
        if (confirmation.parentNode) {
          confirmation.parentNode.removeChild(confirmation);
        }
        this.confirmations.delete(confirmation);
      }, 300);
    }
  }

  clearConfirmations() {
    this.confirmations.forEach(confirmation => {
      this.removeConfirmation(confirmation);
    });
  }

  showProgress(progress = 0, message = '') {
    let progressBar = document.querySelector('.ai-agent-progress');
    
    if (!progressBar) {
      progressBar = document.createElement('div');
      progressBar.className = 'ai-agent-progress';
      progressBar.innerHTML = '<div class="ai-agent-progress-bar"></div>';
      document.body.appendChild(progressBar);
    }
    
    const bar = progressBar.querySelector('.ai-agent-progress-bar');
    bar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
    
    if (message) {
      progressBar.title = message;
    }
    
    return progressBar;
  }

  hideProgress() {
    const progressBar = document.querySelector('.ai-agent-progress');
    if (progressBar) {
      progressBar.remove();
    }
  }

  showStatus(status, message) {
    let statusEl = document.querySelector('.ai-agent-status');
    
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.className = 'ai-agent-status';
      statusEl.innerHTML = `
        <div class="ai-agent-status-dot"></div>
        <span class="ai-agent-status-text">${message}</span>
      `;
      document.body.appendChild(statusEl);
    }
    
    const dot = statusEl.querySelector('.ai-agent-status-dot');
    const text = statusEl.querySelector('.ai-agent-status-text');
    
    dot.className = `ai-agent-status-dot ${status}`;
    text.textContent = message;
    
    return statusEl;
  }

  hideStatus() {
    const statusEl = document.querySelector('.ai-agent-status');
    if (statusEl) {
      statusEl.remove();
    }
  }

  clearAllOverlays() {
    this.clearHighlights();
    this.clearNotifications();
    this.clearConfirmations();
    this.hideProgress();
    this.hideStatus();
  }

  getNotificationIcon(type) {
    const icons = {
      success: '✓',
      warning: '⚠',
      error: '✗',
      info: 'ℹ'
    };
    return icons[type] || icons.info;
  }

  // Utility methods for element highlighting
  highlightElements(elements, options = {}) {
    const highlights = [];
    elements.forEach((element, index) => {
      const highlight = this.highlightElement(element, {
        ...options,
        tooltip: options.tooltip ? options.tooltip[index] : null
      });
      highlights.push(highlight);
    });
    return highlights;
  }

  highlightInteractiveElements() {
    const interactiveSelectors = [
      'button', 'input', 'select', 'textarea', 'a[href]',
      '[onclick]', '[role="button"]', '[tabindex]'
    ];
    
    const elements = [];
    interactiveSelectors.forEach(selector => {
      const found = document.querySelectorAll(selector);
      found.forEach(el => {
        if (this.isElementVisible(el)) {
          elements.push(el);
        }
      });
    });
    
    return this.highlightElements(elements, {
      tooltip: elements.map(el => this.getElementDescription(el))
    });
  }

  isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth
    );
  }

  getElementDescription(element) {
    const text = element.textContent?.trim().substring(0, 50) || '';
    const placeholder = element.placeholder || '';
    const type = element.type || '';
    const tagName = element.tagName.toLowerCase();
    
    if (text) return `${tagName}: ${text}`;
    if (placeholder) return `${tagName}: ${placeholder}`;
    if (type) return `${tagName}[${type}]`;
    
    return tagName;
  }
}

// Initialize overlay manager
const overlayManager = new OverlayManager();
overlayManager.initialize();

// Export for use by content script
window.aiAgentOverlay = overlayManager;
