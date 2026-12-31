for (const gallery of document.querySelectorAll('.drawing')) {
  const controls = gallery.querySelector('.controls')
  if (!controls) continue
  const slides = gallery.querySelectorAll('.slide')
  const segments = gallery.querySelectorAll('.segments i')
  const counter = gallery.querySelector('output')
  const pad = n => String(n).padStart(2,'0')
  let index = 0
  function move(step) {
    const focusSlide = document.activeElement === slides[index]
    slides[index].hidden = true
    segments[index].classList.remove('lit')
    index = (index + step + slides.length) % slides.length
    slides[index].hidden = false
    if (focusSlide) slides[index].focus({preventScroll:true})
    segments[index].classList.add('lit')
    counter.textContent = pad(index + 1) + ' / ' + pad(slides.length)
  }
  controls.firstElementChild.onclick = () => move(-1)
  controls.lastElementChild.onclick = () => move(1)
  controls.hidden = false
  gallery.onkeydown = event => {
    if (event.key === 'ArrowRight') move(1)
    if (event.key === 'ArrowLeft') move(-1)
  }
}
const menu = document.querySelector('.mobile')
document.addEventListener('click',event => {
  if (!event.target.closest('.mobile summary')) menu.open = false
})
document.addEventListener('keydown',event => {
  if (menu.open && event.key === 'Escape') {
    menu.open = false
    menu.querySelector('summary').focus()
  }
})
