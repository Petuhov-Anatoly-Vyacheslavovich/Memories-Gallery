// ===== ПЕРЕМЕННЫЕ =====
const gallery = document.getElementById('gallery')
const uploadBtn = document.getElementById('uploadBtn')
const fileInput = document.getElementById('fileInput')
const modal = document.getElementById('modal')
const deleteModal = document.getElementById('deleteModal')
const cancelBtn = document.getElementById('cancelBtn')
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn')
const addPhotoBtn = document.getElementById('addPhotoBtn')
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn')
const clearBtn = document.getElementById('clearBtn')
const musicBtn = document.getElementById('musicBtn')
const music = document.getElementById('music')
const preloader = document.getElementById('preloader')
const toastContainer = document.getElementById('toastContainer')

let frames = []
let currentFiles = []
let frameCounter = 0
let scrollPos = 0
let targetScrollPos = 0
let frameToDelete = null
let db
let animationId = null

// ===== СИСТЕМА УВЕДОМЛЕНИЙ =====
function showToast(message, type = 'info', duration = 3000) {
	const toast = document.createElement('div')
	toast.className = `toast ${type}`
	toast.textContent = message

	toastContainer.appendChild(toast)

	setTimeout(() => {
		toast.style.animation = 'toast-slide 0.4s ease reverse'
		setTimeout(() => toast.remove(), 400)
	}, duration)
}

// ===== АНИМИРОВАННЫЙ ФОН С ЧАСТИЦАМИ =====
class ParticleSystem {
	constructor() {
		this.canvas = document.getElementById('particles-canvas')
		this.ctx = this.canvas.getContext('2d')
		this.particles = []
		this.resize()
		this.init()
		this.animate()

		window.addEventListener('resize', () => this.resize())
	}

	resize() {
		this.canvas.width = window.innerWidth
		this.canvas.height = window.innerHeight
	}

	init() {
		const particleCount = Math.min(80, Math.floor(window.innerWidth / 20))

		for (let i = 0; i < particleCount; i++) {
			this.particles.push({
				x: Math.random() * this.canvas.width,
				y: Math.random() * this.canvas.height,
				vx: (Math.random() - 0.5) * 0.3,
				vy: (Math.random() - 0.5) * 0.3,
				size: Math.random() * 2 + 1,
				opacity: Math.random() * 0.5 + 0.2,
				hue: Math.random() * 60 + 30, // От золотого до оранжевого
			})
		}
	}

	animate() {
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

		this.particles.forEach(particle => {
			// Движение
			particle.x += particle.vx
			particle.y += particle.vy

			// Границы
			if (particle.x < 0 || particle.x > this.canvas.width) particle.vx *= -1
			if (particle.y < 0 || particle.y > this.canvas.height) particle.vy *= -1

			// Рисование частицы
			this.ctx.beginPath()
			this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
			this.ctx.fillStyle = `hsla(${particle.hue}, 100%, 60%, ${particle.opacity})`
			this.ctx.fill()

			// Свечение
			this.ctx.shadowBlur = 10
			this.ctx.shadowColor = `hsla(${particle.hue}, 100%, 60%, ${particle.opacity})`
		})

		// Соединение близких частиц
		this.particles.forEach((p1, i) => {
			this.particles.slice(i + 1).forEach(p2 => {
				const dx = p1.x - p2.x
				const dy = p1.y - p2.y
				const distance = Math.sqrt(dx * dx + dy * dy)

				if (distance < 120) {
					this.ctx.beginPath()
					this.ctx.moveTo(p1.x, p1.y)
					this.ctx.lineTo(p2.x, p2.y)
					this.ctx.strokeStyle = `hsla(45, 100%, 60%, ${0.15 * (1 - distance / 120)})`
					this.ctx.lineWidth = 0.5
					this.ctx.stroke()
				}
			})
		})

		requestAnimationFrame(() => this.animate())
	}
}

// ===== INDEXED DB =====
const DB_NAME = 'MemoriesGalleryDB'
const DB_VERSION = 1
const STORE_NAME = 'photos'

function initDB() {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION)

		request.onerror = () => reject(request.error)
		request.onsuccess = () => {
			db = request.result
			resolve(db)
		}

		request.onupgradeneeded = event => {
			const database = event.target.result

			if (!database.objectStoreNames.contains(STORE_NAME)) {
				const store = database.createObjectStore(STORE_NAME, {
					keyPath: 'id',
					autoIncrement: true,
				})
				store.createIndex('timestamp', 'timestamp', { unique: false })
			}
		}
	})
}

async function savePhoto(photoData) {
	return new Promise((resolve, reject) => {
		const transaction = db.transaction([STORE_NAME], 'readwrite')
		const store = transaction.objectStore(STORE_NAME)

		photoData.timestamp = Date.now()
		const request = store.add(photoData)

		request.onsuccess = () => resolve(request.result)
		request.onerror = () => reject(request.error)
	})
}

async function deletePhoto(id) {
	return new Promise((resolve, reject) => {
		const transaction = db.transaction([STORE_NAME], 'readwrite')
		const store = transaction.objectStore(STORE_NAME)
		const request = store.delete(id)

		request.onsuccess = () => resolve()
		request.onerror = () => reject(request.error)
	})
}

async function getAllPhotos() {
	return new Promise((resolve, reject) => {
		const transaction = db.transaction([STORE_NAME], 'readonly')
		const store = transaction.objectStore(STORE_NAME)
		const request = store.getAll()

		request.onsuccess = () => resolve(request.result)
		request.onerror = () => reject(request.error)
	})
}

async function clearAllPhotos() {
	return new Promise((resolve, reject) => {
		const transaction = db.transaction([STORE_NAME], 'readwrite')
		const store = transaction.objectStore(STORE_NAME)
		const request = store.clear()

		request.onsuccess = () => resolve()
		request.onerror = () => reject(request.error)
	})
}

async function updateStorageInfo() {
	try {
		const photos = await getAllPhotos()
		const count = photos.length

		let info = document.querySelector('.storage-info')
		if (!info) {
			info = document.createElement('div')
			info.className = 'storage-info'
			document.body.appendChild(info)
		}

		const storageText = info.querySelector('.storage-text')
		if (storageText) {
			if (count === 0) {
				storageText.textContent = 'Нет фото'
			} else {
				storageText.textContent = `${count} ${getPhotoWord(count)}`
			}
		}
	} catch (e) {
		console.error('Ошибка получения количества:', e)
	}
}

function getPhotoWord(count) {
	const lastTwo = count % 100
	const lastOne = count % 10

	if (lastTwo >= 11 && lastTwo <= 14) return 'фото'
	if (lastOne === 1) return 'фото'
	if (lastOne >= 2 && lastOne <= 4) return 'фото'
	return 'фото'
}

// ===== СЖАТИЕ ИЗОБРАЖЕНИЯ =====
function compressImage(file, maxWidth = 1000, quality = 0.75) {
	return new Promise(resolve => {
		const reader = new FileReader()
		reader.onload = e => {
			const img = new Image()
			img.onload = () => {
				const canvas = document.createElement('canvas')
				let width = img.width
				let height = img.height

				if (width > maxWidth) {
					height = (height * maxWidth) / width
					width = maxWidth
				}

				canvas.width = width
				canvas.height = height

				const ctx = canvas.getContext('2d')
				ctx.drawImage(img, 0, 0, width, height)

				resolve(canvas.toDataURL('image/jpeg', quality))
			}
			img.src = e.target.result
		}
		reader.readAsDataURL(file)
	})
}

// ===== 3D SCROLL SETUP =====
function initFrames() {
	frames = Array.from(document.querySelectorAll('.frame'))
	const spacing = parseInt(
		getComputedStyle(document.documentElement).getPropertyValue(
			'--frame-spacing',
		),
	)

	frames.forEach((frame, index) => {
		const zPos = -(index * spacing)
		frame.style.transform = `translateZ(${zPos}px)`
		frame.dataset.index = index
	})
}

// ===== ЦИКЛ АНИМАЦИИ =====
function animate() {
	// Плавная интерполяция с easing
	const ease = 0.08
	scrollPos += (targetScrollPos - scrollPos) * ease

	frames.forEach(frame => {
		const spacing = parseInt(
			getComputedStyle(document.documentElement).getPropertyValue(
				'--frame-spacing',
			),
		)
		const baseZ = -(parseInt(frame.dataset.index) * spacing)
		const newZ = baseZ + scrollPos

		frame.style.transform = `translateZ(${newZ}px)`

		// Определяем видимость
		const isVisible = newZ > -1500 && newZ < 500
		const wasVisible = frame.classList.contains('visible')

		if (isVisible && !wasVisible) {
			frame.classList.add('visible')
		} else if (!isVisible && wasVisible) {
			frame.classList.remove('visible')
		}
	})

	animationId = requestAnimationFrame(animate)
}

// ===== ОБРАБОТЧИКИ СКРОЛЛА =====
window.addEventListener(
	'wheel',
	e => {
		e.preventDefault()
		targetScrollPos += e.deltaY * 0.5
		targetScrollPos = Math.max(
			0,
			Math.min(targetScrollPos, frames.length * 1000),
		)
		localStorage.setItem('memories_scroll', scrollPos)
	},
	{ passive: false },
)

let touchStartY = 0

window.addEventListener(
	'touchstart',
	e => {
		touchStartY = e.touches[0].clientY
	},
	{ passive: true },
)

window.addEventListener(
	'touchmove',
	e => {
		e.preventDefault()
		const touchY = e.touches[0].clientY
		const delta = (touchStartY - touchY) * 2
		targetScrollPos += delta
		targetScrollPos = Math.max(
			0,
			Math.min(targetScrollPos, frames.length * 1000),
		)
		touchStartY = touchY
		localStorage.setItem('memories_scroll', scrollPos)
	},
	{ passive: false },
)

window.addEventListener('keydown', e => {
	const step = 200
	if (e.key === 'ArrowDown' || e.key === 'PageDown') {
		targetScrollPos += step
	} else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
		targetScrollPos -= step
	} else if (e.key === 'Home') {
		targetScrollPos = 0
	} else if (e.key === 'End') {
		targetScrollPos = frames.length * 1000
	}
	targetScrollPos = Math.max(0, Math.min(targetScrollPos, frames.length * 1000))
	localStorage.setItem('memories_scroll', scrollPos)
})

// ===== ЗАГРУЗКА ИЗ БД =====
async function loadFromDB() {
	try {
		const photos = await getAllPhotos()

		photos.forEach(photo => {
			createPhotoFrame(
				photo.image,
				photo.title,
				photo.year,
				photo.desc,
				false,
				photo.id,
			)
		})

		setTimeout(() => {
			initFrames()
			loadScrollPosition()
			updateStorageInfo()

			// Скрываем прелоадер
			if (preloader) {
				preloader.classList.add('hidden')
				setTimeout(() => preloader.remove(), 500)
			}
		}, 300)
	} catch (e) {
		console.error('Ошибка загрузки:', e)
		showToast('Ошибка загрузки воспоминаний', 'error')

		if (preloader) {
			preloader.classList.add('hidden')
		}
	}
}

function loadScrollPosition() {
	const saved = localStorage.getItem('memories_scroll')
	if (saved) {
		scrollPos = parseFloat(saved)
		targetScrollPos = scrollPos
	}
}

// ===== ЗАГРУЗКА ФАЙЛОВ =====
uploadBtn.addEventListener('click', () => {
	fileInput.click()
})

fileInput.addEventListener('change', e => {
	currentFiles = Array.from(e.target.files)
	if (currentFiles.length > 0) {
		modal.classList.add('active')

		// Автоматически заполняем год текущим
		const yearInput = document.getElementById('eventYear')
		if (!yearInput.value) {
			yearInput.value = new Date().getFullYear()
		}
	}
})

cancelBtn.addEventListener('click', () => {
	modal.classList.remove('active')
	fileInput.value = ''
	currentFiles = []
})

// Закрытие модального окна по клику на крестик
document.getElementById('closeModalBtn')?.addEventListener('click', () => {
	modal.classList.remove('active')
	fileInput.value = ''
	currentFiles = []
})

// Закрытие модального окна по клику на фон
modal.querySelector('.modal-backdrop')?.addEventListener('click', () => {
	modal.classList.remove('active')
	fileInput.value = ''
	currentFiles = []
})

addPhotoBtn.addEventListener('click', async () => {
	const title = document.getElementById('eventTitle').value.trim()
	const year = document.getElementById('eventYear').value
	const desc = document.getElementById('eventDesc').value.trim()

	if (currentFiles.length === 0) {
		showToast('Выберите фото!', 'error')
		return
	}

	if (!title || !year) {
		showToast('Заполните название и год!', 'error')
		return
	}

	// Показываем загрузку
	const originalText = addPhotoBtn.querySelector('span').textContent
	addPhotoBtn.querySelector('span').textContent = 'Загрузка...'
	addPhotoBtn.disabled = true

	try {
		// Сжимаем и сохраняем каждое фото
		for (const file of currentFiles) {
			const compressed = await compressImage(file, 1000, 0.75)

			const photoData = {
				image: compressed,
				title: title,
				year: year,
				desc: desc,
			}

			await savePhoto(photoData)
			createPhotoFrame(compressed, title, year, desc, false)
		}

		await updateStorageInfo()

		// Сброс формы
		modal.classList.remove('active')
		fileInput.value = ''
		currentFiles = []
		document.getElementById('eventTitle').value = ''
		document.getElementById('eventYear').value = ''
		document.getElementById('eventDesc').value = ''

		setTimeout(() => {
			initFrames()
		}, 100)

		showToast(
			`✨ Добавлено ${currentFiles.length || 1} воспоминаний!`,
			'success',
		)
	} catch (e) {
		console.error('Ошибка сохранения:', e)
		showToast('Ошибка при сохранении фото!', 'error')
	} finally {
		addPhotoBtn.querySelector('span').textContent = originalText
		addPhotoBtn.disabled = false
	}
})

// ===== СОЗДАНИЕ ФОТО-РАМКИ =====
function createPhotoFrame(imageSrc, title, year, desc, save = true, id = null) {
	frameCounter++

	const frame = document.createElement('div')
	frame.className = 'frame'
	frame.dataset.index = frameCounter
	if (id) frame.dataset.dbId = id

	frame.innerHTML = `
    <button class="frame-delete-btn" title="Удалить">✕</button>
    <div class="frame-content">
      <div class="photo-wrapper">
        <img src="${imageSrc}" alt="${title}" class="frame-photo">
      </div>
      <div class="frame-info">
        <h2>${title}</h2>
        <div class="year">${year}</div>
        <p>${desc}</p>
      </div>
    </div>
  `

	// Кнопка удаления
	const deleteBtn = frame.querySelector('.frame-delete-btn')
	deleteBtn.addEventListener('click', e => {
		e.stopPropagation()
		frameToDelete = frame
		deleteModal.classList.add('active')
	})

	// Эффект параллакса при наведении
	const photoWrapper = frame.querySelector('.photo-wrapper')
	photoWrapper.addEventListener('mousemove', e => {
		const rect = photoWrapper.getBoundingClientRect()
		const x = e.clientX - rect.left
		const y = e.clientY - rect.top

		const centerX = rect.width / 2
		const centerY = rect.height / 2

		const rotateX = (y - centerY) / 20
		const rotateY = (centerX - x) / 20

		photoWrapper.style.transform = `translateZ(80px) scale(1.02) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`
	})

	photoWrapper.addEventListener('mouseleave', () => {
		photoWrapper.style.transform = 'translateZ(50px)'
	})

	const finalFrame = document.querySelector('.frame-final')
	gallery.insertBefore(frame, finalFrame)
}

// ===== УДАЛЕНИЕ РАМКИ =====
cancelDeleteBtn.addEventListener('click', () => {
	deleteModal.classList.remove('active')
	frameToDelete = null
})

// Закрытие модального окна удаления по клику на фон
deleteModal.querySelector('.modal-backdrop')?.addEventListener('click', () => {
	deleteModal.classList.remove('active')
	frameToDelete = null
})

confirmDeleteBtn.addEventListener('click', async () => {
	if (frameToDelete) {
		try {
			const dbId = frameToDelete.dataset.dbId
			if (dbId) {
				await deletePhoto(parseInt(dbId))
				await updateStorageInfo()
			}

			// Анимация удаления
			frameToDelete.style.animation = 'frame-disappear 0.5s ease forwards'

			setTimeout(() => {
				frameToDelete.remove()
				frameToDelete = null
				deleteModal.classList.remove('active')
				initFrames()
				showToast('🗑️ Воспоминание удалено', 'success')
			}, 500)
		} catch (e) {
			console.error('Ошибка удаления:', e)
			showToast('Ошибка при удалении!', 'error')
		}
	}
})

// ===== ОЧИСТКА ВСЕХ =====
clearBtn.addEventListener('click', async () => {
	if (confirm('Удалить ВСЕ фото? Это нельзя отменить!')) {
		try {
			await clearAllPhotos()

			const photoFrames = document.querySelectorAll(
				'.frame:not(.frame-title):not(.frame-final)',
			)

			// Анимация удаления всех рамок
			photoFrames.forEach((frame, index) => {
				setTimeout(() => {
					frame.style.animation = 'frame-disappear 0.5s ease forwards'
					setTimeout(() => frame.remove(), 500)
				}, index * 100)
			})

			setTimeout(
				() => {
					scrollPos = 0
					targetScrollPos = 0
					localStorage.removeItem('memories_scroll')
					initFrames()
					updateStorageInfo()
					showToast('🗑️ Все воспоминания удалены', 'success')
				},
				photoFrames.length * 100 + 500,
			)
		} catch (e) {
			console.error('Ошибка очистки:', e)
			showToast('Ошибка при удалении всех фото!', 'error')
		}
	}
})

// ===== МУЗЫКА =====
musicBtn.addEventListener('click', () => {
	if (music.paused) {
		music
			.play()
			.then(() => {
				musicBtn.classList.remove('paused')
				showToast('🎵 Музыка включена', 'success')
			})
			.catch(e => {
				console.error('Ошибка воспроизведения:', e)
				showToast('Не удалось воспроизвести музыку', 'error')
			})
	} else {
		music.pause()
		musicBtn.classList.add('paused')
		showToast('🔇 Музыка выключена', 'info')
	}
})

// ===== ИНИЦИАЛИЗАЦИЯ =====
window.addEventListener('load', async () => {
	try {
		// Запускаем систему частиц
		new ParticleSystem()

		await initDB()
		initFrames()
		animate()
		await loadFromDB()
	} catch (e) {
		console.error('Ошибка инициализации:', e)
		showToast('Ошибка при загрузке базы данных!', 'error')

		if (preloader) {
			preloader.classList.add('hidden')
		}
	}
})

// Добавляем CSS анимацию для удаления рамок
const style = document.createElement('style')
style.textContent = `
  @keyframes frame-disappear {
    from {
      opacity: 1;
      transform: translateZ(var(--z, 0px)) scale(1);
    }
    to {
      opacity: 0;
      transform: translateZ(var(--z, 0px)) scale(0.8) rotate(10deg);
    }
  }
`
document.head.appendChild(style)
