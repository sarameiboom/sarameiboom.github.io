(async () => {
  const URL = "my_model/"; // je Teachable Machine model

  const startBtn = document.getElementById("startBtn");

  startBtn.addEventListener("click", async () => {
    startBtn.style.display = "none"; // knop verdwijnt

    // --- Webcam setup ---
    try {
      webcam = new tmImage.Webcam(400, 300, true, { facingMode: "user" });
      await webcam.setup();
      await webcam.play();
      document.getElementById("webcam-container").appendChild(webcam.canvas);
      console.log("Webcam ready!");
    } catch (err) {
      console.error("Webcam initialization failed:", err);
      return;
    }

    // --- Model laden ---
    try {
      model = await tmImage.load(URL + "model.json", URL + "metadata.json");
      console.log("Model loaded!");
    } catch (err) {
      console.error("Model loading failed:", err);
      return;
    }

    // Start de detectielus
    loop();
  });

  const images = {
    Boos: "my_images/Ogen-emotie-boos.png",
    Verdrietig: "my_images/Ogen-emotie-verdrietig.png",
    Verward: "my_images/Ogen-emotie-verward.png",
    Geirriteerd: "my_images/Ogen-emotie-geirriteerd.png",
    Moe: "my_images/Ogen-emotie-moe.png",
    Neutral: "my_images/Ogen-Beginscherm.png",
  };

  let model = null;
  let webcam = null;

  const confidenceThreshold = 0.9;
  const maxThreshold = 1.0;
  const holdTime = 2000;
  const cooldown = 4000;
  const bufferSize = 5;
  const displayHoldDuration = 5000;
  const neutralHoldDuration = 500;

  const holdStart = {};
  const lastPlayed = {};
  const predictionBuffer = {};
  let currentDetectedClass = null; // huidige detectie
  let currentDisplayedClass = "Neutral"; // wat er nu op het scherm staat
  let lastDetectionTime = 0;
  let lastNeutralTime = 0;

  const imageDiv = document.getElementById("image-display");
  const predictionText = document.getElementById("prediction");

  // Begin met neutral beeld
  imageDiv.innerHTML = `<img src="${images.Neutral}" alt="Neutral">`;

  // --- Webcam setup ---
  try {
    webcam = new tmImage.Webcam(400, 300, true, { facingMode: "user" });
    await webcam.setup();
    await webcam.play();
    document.getElementById("webcam-container").appendChild(webcam.canvas);
    console.log("Webcam ready!");
  } catch (err) {
    console.error("Webcam initialization failed:", err);
    return;
  }

  // --- Model laden ---
  try {
    model = await tmImage.load(URL + "model.json", URL + "metadata.json");
    console.log("Model loaded!");
  } catch (err) {
    console.error("Model loading failed:", err);
    return;
  }

  // --- Main loop ---
  async function loop() {
    webcam.update();
    if (model) await predict();
    requestAnimationFrame(loop);
  }

  // --- Predict functie ---
  async function predict() {
    try {
      const prediction = await model.predict(webcam.canvas);

      // Vind hoogste kans
      let highest = prediction.reduce((a, b) =>
        a.probability > b.probability ? a : b
      );
      const className = highest.className;
      const prob = highest.probability;

      // Buffer per class
      if (!predictionBuffer[className]) predictionBuffer[className] = [];
      predictionBuffer[className].push(prob);
      if (predictionBuffer[className].length > bufferSize)
        predictionBuffer[className].shift();
      const avgProb =
        predictionBuffer[className].reduce((a, b) => a + b, 0) /
        predictionBuffer[className].length;

      const now = Date.now();

      console.log("Detected:", className, "AvgProb:", avgProb.toFixed(2));

      // --- Houd vorige detectie vast ---
      if (
        currentDetectedClass &&
        now - lastDetectionTime < displayHoldDuration
      ) {
        predictionText.innerText = `Detected: ${currentDetectedClass}`;
        return;
      }

      // --- Als geen sterke detectie, laat neutral staan ---
      if (avgProb < confidenceThreshold) {
        if (currentDisplayedClass !== "Neutral") {
          imageDiv.innerHTML = `<img src="${images.Neutral}" alt="Neutral">`;
          currentDisplayedClass = "Neutral";
        }
        predictionText.innerText = "No detection";
        currentDetectedClass = null;
        lastNeutralTime = now;
        return;
      }

      // --- Toon detectie ---
      predictionText.innerText = `Detected: ${className} (${(
        avgProb * 100
      ).toFixed(2)}%)`;

      // --- Buffers, hold-time en cooldown ---
      if (avgProb >= confidenceThreshold && avgProb <= maxThreshold) {
        if (!holdStart[className]) holdStart[className] = now;

        if (now - holdStart[className] >= holdTime) {
          if (
            !lastPlayed[className] ||
            now - lastPlayed[className] > cooldown
          ) {
            // Alleen vernieuwen als het beeld verandert
            if (currentDisplayedClass !== className) {
              imageDiv.innerHTML = `<img src="${images[className]}" alt="${className}">`;
              currentDisplayedClass = className;
            }

            currentDetectedClass = className;
            lastDetectionTime = now;
            lastPlayed[className] = now;
          }
          holdStart[className] = null;
        }
      } else {
        holdStart[className] = null;
      }
    } catch (err) {
      console.error("Prediction failed:", err);
    }
  }

  loop();
})();
