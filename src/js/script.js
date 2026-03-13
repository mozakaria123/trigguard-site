/* ========== Fade-in on scroll animation ========== */
(function() {
  const fadeElements = document.querySelectorAll('.fade-in');
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { 
    threshold: 0.15,
    rootMargin: '0px 0px -50px 0px'
  });
  
  fadeElements.forEach(el => {
    el.classList.add('hidden');
    observer.observe(el);
  });
})();
