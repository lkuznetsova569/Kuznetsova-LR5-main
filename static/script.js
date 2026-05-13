// Для отображения предсказаний это приложение имеет:
// 1. Видео, показывающее поток с веб-камеры пользователя
// 2. Холст (canvas), который накладывается на видео и показывает предсказания
// При загрузке страницы пользователю запрашивается разрешение на использование веб-камеры.
// После этого модель инициализируется и начинает делать предсказания.
// При первом предсказании в detectFrame() происходит этап инициализации,
// чтобы подготовить холст, на котором будут отображаться предсказания.

// Объект для хранения соответствия между классом объекта и цветом рамки
var bounding_box_colors = {};

// Уверенность пользователя (порог отображения предсказаний)
var user_confidence = 0.6;

// Список возможных цветов для рамок. Измените эти цвета, чтобы настроить внешний вид.
var color_choices = [
  "#C7FC00",
  "#FF00FF",
  "#8622FF",
  "#FE0056",
  "#00FFCE",
  "#FF8000",
  "#00B7EB",
  "#FFFF00",
  "#0E7AFE",
  "#FFABAB",
  "#0000FF",
  "#CCCCCC",
];

// Флаг, указывающий, был ли уже настроен холст
var canvas_painted = false;
// Получение элемента холста по ID
var canvas = document.getElementById("video_canvas");
// Контекст для рисования на холсте (2D)
var ctx = canvas.getContext("2d");

// Создание экземпляра движка инференса (из библиотеки inferencejs)
const inferEngine = new inferencejs.InferenceEngine();
// Идентификатор рабочего процесса модели (воркера)
var modelWorkerId = null;

// Основная функция, которая вызывается для каждого кадра видео
function detectFrame() {
  // При первом запуске инициализируется холст.
  // При всех последующих запусках выполняется инференс с использованием кадра видео.
  // Для каждого кадра видео рисуются ограничивающие рамки на холсте.

  // Если модель ещё не загружена, запрашиваем следующий кадр
  if (!modelWorkerId) return requestAnimationFrame(detectFrame);

  // Запуск инференса на текущем кадре видео
  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {

    // Если холст ещё не был настроен (первое предсказание)
    if (!canvas_painted) {
      var video_start = document.getElementById("video1");

      // Синхронизация позиций холста с видеоэлементом
      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";
      video_start.style.display = "block";
      canvas.style.display = "absolute";
      canvas_painted = true;

      // Скрываем индикатор загрузки
      var loading = document.getElementById("loading");
      loading.style.display = "none";
    }
    // Запрашиваем следующий кадр для непрерывной обработки
    requestAnimationFrame(detectFrame);
    // Очищаем холст перед рисованием новых рамок
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (video) {
      drawBoundingBoxes(predictions, ctx);
    }
  });
}

// Функция рисования ограничивающих рамок на основе предсказаний
function drawBoundingBoxes(predictions, ctx) {
  // Для каждого предсказания выбирается (или назначается) цвет рамки,
  // затем применяется масштабирование, чтобы рамки точно обводили объект.

  // Если вы хотите что-то сделать с предсказаниями (например, вывести на страницу,
  // отметить элементы списка или сохранить), начните с этой функции.

  for (var i = 0; i < predictions.length; i++) {
    var confidence = predictions[i].confidence;

    console.log(user_confidence); // вывод порога уверенности в консоль

    // Пропускаем предсказания с уверенностью ниже заданного пользователем порога
    if (confidence < user_confidence) {
      continue;
    }

    // Если для этого класса уже назначен цвет, используем его
    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
    } else {
      // Иначе выбираем случайный цвет из списка
      var color =
        color_choices[Math.floor(Math.random() * color_choices.length)];
      ctx.strokeStyle = color;
      // Удаляем выбранный цвет из списка, чтобы не повторяться
      color_choices.splice(color_choices.indexOf(color), 1);

      // Сохраняем соответствие класс -> цвет
      bounding_box_colors[predictions[i].class] = color;
    }

    var prediction = predictions[i];
    // Преобразование координат bbox: x,y – центр, поэтому вычисляем левый верхний угол
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    var width = prediction.bbox.width;
    var height = prediction.bbox.height;

    // Рисуем прямоугольник (заливка прозрачная, только контур)
    ctx.rect(x, y, width, height);
    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();

    // Настройка стиля линии и отрисовка контура
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);
    ctx.font = "25px Arial";
    // Выводим текст с классом объекта и процентом уверенности над рамкой
    ctx.fillText(prediction.class + " " + Math.round(confidence * 100) + "%", x, y - 10);
  }
}

// Функция инициализации инференса с веб-камеры
function webcamInference() {
  // Запрашиваем разрешение на использование камеры, затем запускаем основное приложение.
  var loading = document.getElementById("loading");
  loading.style.display = "block"; // показываем индикатор загрузки

  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } }) // запрос доступа к задней камере
    .then(function(stream) {
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";

      // Скрываем видео, пока поток не готов
      video.style.display = "none";
      video.setAttribute("playsinline", ""); // для корректной работы на мобильных устройствах

      // Вставляем видео после элемента холста
      document.getElementById("video_canvas").after(video);

      // Когда метаданные видео загружены, запускаем воспроизведение
      video.onloadedmetadata = function() {
        video.play();
      }

      // Когда видео начало воспроизводиться, устанавливаем размеры
      video.onplay = function() {
        height = video.videoHeight;
        width = video.videoWidth;

        // Масштабируем видео (коэффициент 0.75, но здесь просто заданы фиксированные размеры)
        video.width = width;
        video.height = height;
        video.style.width = 640 + "px";
        video.style.height = 480 + "px";

        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;

        // Показываем холст
        document.getElementById("video_canvas").style.display = "block";
      };

      ctx.scale(1, 1); // масштаб контекста (без изменений)

      // Загружаем модель Roboflow, используя publishable_key, имя модели и версию
      // (эти переменные должны быть определены глобально, например, в HTML)
      inferEngine.startWorker(MODEL_NAME, MODEL_VERSION, publishable_key, [{ scoreThreshold: CONFIDENCE_THRESHOLD }])
        .then((id) => {
          modelWorkerId = id; // сохраняем ID воркера
          // Запускаем цикл обработки кадров
          detectFrame();
        });
    })
    .catch(function(err) {
      console.log(err); // вывод ошибок в консоль
    });
}

// Функция изменения порога уверенности пользователем
function changeConfidence () {
  // Считываем значение из ползунка (от 0 до 100) и делим на 100, чтобы получить дробь
  user_confidence = document.getElementById("confidence").value / 100;
}

// Добавляем обработчик события для ползунка уверенности
document.getElementById("confidence").addEventListener("input", changeConfidence);

// Запускаем процесс инференса с веб-камеры
webcamInference();