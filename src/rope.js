import { toggleTheme } from './theme.js';

const canvas = document.getElementById('ropeCanvas');
const hit = document.getElementById('ropeHit');

if (canvas && hit) {
  initRope(canvas, hit);
}

function initRope(canvasElement, hitElement) {
  const context = canvasElement.getContext('2d');
  if (!context) {
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const width = 260;
  const height = 170;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const anchor = { x: 150, y: 8 };
  const pullRadiusX = 100;
  const pullRadiusY = 150;
  const segmentCount = 12;
  const segmentLength = 5.9;
  const restLength = segmentCount * segmentLength;
  const restTipY = anchor.y + restLength;
  const gravity = 0.2;
  const damping = 0.994;
  const iterations = 6;
  const stiffness = 0.55;
  const grabRadius = 26;
  const magnetRadius = 70;
  const darkStops = [
    { at: 0, rgb: [139, 152, 169] },
    { at: 0.45, rgb: [231, 237, 245] },
    { at: 0.78, rgb: [110, 168, 255] },
    { at: 1, rgb: [59, 130, 246] }
  ];
  const lightStops = [
    { at: 0, rgb: [100, 116, 139] },
    { at: 0.45, rgb: [37, 99, 235] },
    { at: 0.78, rgb: [29, 78, 216] },
    { at: 1, rgb: [30, 58, 138] }
  ];

  canvasElement.width = width * dpr;
  canvasElement.height = height * dpr;
  context.scale(dpr, dpr);

  const points = [];
  for (let index = 0; index <= segmentCount; index += 1) {
    points.push({
      x: anchor.x,
      y: anchor.y + index * segmentLength,
      previousX: anchor.x,
      previousY: anchor.y + index * segmentLength,
      invMass: index === 0 ? 0 : 1
    });
  }

  const pointer = { x: anchor.x, y: restTipY };
  const velocity = { x: 0, y: 0 };

  let grabbedIndex = null;
  let hovering = false;
  let magnetic = false;
  let frame = null;
  let lastTime = 0;
  let accumulator = 0;
  let idleFrames = 0;
  let displayedPull = 0;
  let knobScale = 1;
  let dragDistance = 0;
  let lastMoveTime = 0;

  function toCanvasPoint(event) {
    const rect = canvasElement.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    const rawX = (event.clientX - rect.left) * scaleX;
    const rawY = (event.clientY - rect.top) * scaleY;
    const deltaX = rawX - anchor.x;
    const deltaY = rawY - anchor.y;
    const radiusX = deltaX / pullRadiusX;
    const radiusY = deltaY / pullRadiusY;
    const norm = Math.sqrt(radiusX * radiusX + radiusY * radiusY);
    let scale = 1;

    if (norm > 0.55) {
      const eased = 0.55 + 0.45 * (1 - Math.exp(-(norm - 0.55) / 0.45));
      scale = eased / norm;
    }

    return {
      x: anchor.x + deltaX * scale,
      y: Math.max(anchor.y + 2, anchor.y + deltaY * scale)
    };
  }

  function isLightTheme() {
    return document.documentElement.dataset.theme === 'light';
  }

  function colorAt(pull) {
    const clamped = Math.min(1, Math.max(0, pull));
    const colorStops = isLightTheme() ? lightStops : darkStops;

    for (let index = 1; index < colorStops.length; index += 1) {
      const previous = colorStops[index - 1];
      const next = colorStops[index];

      if (clamped <= next.at) {
        const mix = (clamped - previous.at) / (next.at - previous.at);
        const rgb = previous.rgb.map((channel, channelIndex) =>
          Math.round(channel + (next.rgb[channelIndex] - channel) * mix)
        );
        return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
      }
    }

    return isLightTheme() ? 'rgb(30, 58, 138)' : 'rgb(59, 130, 246)';
  }

  function totalLength() {
    let length = 0;
    for (let index = 1; index < points.length; index += 1) {
      length += Math.hypot(
        points[index].x - points[index - 1].x,
        points[index].y - points[index - 1].y
      );
    }
    return length;
  }

  function pullAmount() {
    const tip = points[points.length - 1];
    const drop = Math.max(0, tip.y - restTipY);
    const side = Math.abs(tip.x - anchor.x);
    const stretch = Math.max(0, totalLength() - restLength);
    return Math.min(1, drop / 24 + side / 64 + stretch / 42);
  }

  function solveConstraint(first, second) {
    const deltaX = second.x - first.x;
    const deltaY = second.y - first.y;
    const distance = Math.hypot(deltaX, deltaY) || 0.0001;
    const difference = ((distance - segmentLength) / distance) * stiffness;
    const weight = first.invMass + second.invMass;

    if (weight === 0) {
      return;
    }

    first.x += deltaX * difference * (first.invMass / weight);
    first.y += deltaY * difference * (first.invMass / weight);
    second.x -= deltaX * difference * (second.invMass / weight);
    second.y -= deltaY * difference * (second.invMass / weight);
  }

  function step() {
    for (let index = 1; index < points.length; index += 1) {
      const point = points[index];
      if (point.invMass === 0) {
        continue;
      }

      const velocityX = (point.x - point.previousX) * damping;
      const velocityY = (point.y - point.previousY) * damping;

      point.previousX = point.x;
      point.previousY = point.y;
      point.x += velocityX;
      point.y += velocityY + gravity;
    }

    if (magnetic && grabbedIndex === null) {
      const tip = points[points.length - 1];
      const deltaX = pointer.x - tip.x;
      const deltaY = pointer.y - tip.y;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      if (distance > 2 && distance < magnetRadius) {
        const pull = (1 - distance / magnetRadius) * 0.07;
        tip.x += Math.min(1.4, Math.max(-1.4, deltaX * pull));
        tip.y += Math.min(1.4, Math.max(-1.4, deltaY * pull));
      }
    }

    for (let iteration = 0; iteration < iterations; iteration += 1) {
      for (let index = 0; index < points.length - 1; index += 1) {
        solveConstraint(points[index], points[index + 1]);
      }

      points[0].x = anchor.x;
      points[0].y = anchor.y;

      if (grabbedIndex !== null) {
        points[grabbedIndex].x = pointer.x;
        points[grabbedIndex].y = pointer.y;
      }
    }

    for (const point of points) {
      point.x = Math.min(width - 4, Math.max(4, point.x));
      point.y = Math.min(height - 4, Math.max(4, point.y));
    }
  }

  function traceRope() {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      context.lineTo(points[index].x, points[index].y);
    }
  }

  function drawMount(light) {
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(anchor.x - 9, 1, 18, 6.5, 2.5);
    } else {
      context.rect(anchor.x - 9, 1, 18, 6.5);
    }
    context.fillStyle = light ? '#cbd5e1' : '#2c3847';
    context.fill();
    context.lineWidth = 0.6;
    context.strokeStyle = light ? '#aebbc9' : '#3d4d60';
    context.stroke();

    context.fillStyle = light ? '#8fa0b2' : '#5c6b7d';
    context.beginPath();
    context.arc(anchor.x - 4.5, 4.2, 0.9, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(anchor.x + 4.5, 4.2, 0.9, 0, Math.PI * 2);
    context.fill();
  }

  function draw() {
    context.clearRect(0, 0, width, height);

    const light = isLightTheme();
    const tip = points[points.length - 1];
    const tipColor = colorAt(displayedPull);

    drawMount(light);

    context.lineCap = 'round';
    context.lineJoin = 'round';

    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const point = points[index];
      const progress = index / segmentCount;
      const lineWidth = 3 - progress * 0.5;

      context.beginPath();
      context.moveTo(previous.x, previous.y);
      context.lineTo(point.x, point.y);
      context.lineWidth = lineWidth + 1.5;
      context.strokeStyle = light ? 'rgba(15, 23, 42, 0.18)' : 'rgba(0, 0, 0, 0.5)';
      context.stroke();
    }

    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const point = points[index];
      const progress = index / segmentCount;

      context.beginPath();
      context.moveTo(previous.x, previous.y);
      context.lineTo(point.x, point.y);
      context.lineWidth = 3 - progress * 0.5;
      context.strokeStyle = colorAt(displayedPull * progress);
      context.stroke();
    }

    traceRope();
    context.strokeStyle = light ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.14)';
    context.lineWidth = 0.8;
    context.stroke();

    const radius = 5.4 * knobScale;

    context.beginPath();
    context.arc(tip.x, tip.y, radius, 0, Math.PI * 2);
    context.fillStyle = tipColor;
    context.fill();
    context.strokeStyle = light ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.45)';
    context.lineWidth = 1;
    context.stroke();

    context.beginPath();
    context.arc(tip.x - radius * 0.34, tip.y - radius * 0.38, radius * 0.28, 0, Math.PI * 2);
    context.fillStyle = light ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.38)';
    context.fill();
  }

  function updateLabel() {
    const light = isLightTheme();
    hitElement.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    hitElement.setAttribute('aria-pressed', String(light));
  }

  function kineticEnergy() {
    let energy = 0;
    for (const point of points) {
      const velocityX = point.x - point.previousX;
      const velocityY = point.y - point.previousY;
      energy += velocityX * velocityX + velocityY * velocityY;
    }
    return energy;
  }

  function shouldContinue() {
    if (grabbedIndex !== null) {
      return true;
    }

    if (
      kineticEnergy() > 0.015 ||
      displayedPull > 0.002 ||
      Math.abs(knobScale - 1) > 0.005
    ) {
      idleFrames = 0;
      return true;
    }

    idleFrames += 1;
    return idleFrames < 30;
  }

  function tick(now) {
    frame = null;
    const elapsed = Math.max(0, Math.min(now - lastTime, 50));
    lastTime = now;
    accumulator += elapsed;

    let steps = 0;
    while (accumulator >= 16.6667 && steps < 3) {
      step();
      accumulator -= 16.6667;
      steps += 1;
    }

    const targetPull = grabbedIndex !== null ? pullAmount() : 0;
    displayedPull += (targetPull - displayedPull) * 0.2;

    const targetKnob = grabbedIndex !== null ? 1.18 : hovering ? 1.14 : magnetic ? 1.06 : 1;
    knobScale += (targetKnob - knobScale) * 0.2;

    draw();

    if (shouldContinue()) {
      frame = window.requestAnimationFrame(tick);
    } else {
      accumulator = 0;
    }
  }

  function start() {
    if (frame !== null || reduceMotion) {
      return;
    }

    lastTime = window.performance.now();
    frame = window.requestAnimationFrame(tick);
  }

  function nearestPoint(position) {
    let nearestIndex = null;
    let nearestSquared = Infinity;

    for (let index = 1; index < points.length; index += 1) {
      const deltaX = points[index].x - position.x;
      const deltaY = points[index].y - position.y;
      const squared = deltaX * deltaX + deltaY * deltaY;

      if (squared < nearestSquared) {
        nearestSquared = squared;
        nearestIndex = index;
      }
    }

    return { index: nearestIndex, distance: Math.sqrt(nearestSquared) };
  }

  function updateHover(position) {
    if (grabbedIndex !== null) {
      return;
    }

    const nearest = nearestPoint(position);
    hovering = nearest.distance < grabRadius;
    magnetic = nearest.distance < magnetRadius;
    hitElement.classList.toggle('is-hover', hovering);

    if (hovering || magnetic) {
      start();
    }
  }

  function handlePointerMove(event) {
    const next = toCanvasPoint(event);
    const now = window.performance.now();
    const elapsed = Math.max(8, now - lastMoveTime);
    const deltaX = next.x - pointer.x;
    const deltaY = next.y - pointer.y;

    velocity.x += (deltaX / elapsed - velocity.x) * 0.55;
    velocity.y += (deltaY / elapsed - velocity.y) * 0.55;
    lastMoveTime = now;

    if (grabbedIndex !== null) {
      dragDistance += Math.hypot(deltaX, deltaY);
    }

    pointer.x = next.x;
    pointer.y = next.y;

    if (grabbedIndex !== null) {
      points[grabbedIndex].x = pointer.x;
      points[grabbedIndex].y = pointer.y;
    } else {
      updateHover(next);
    }
  }

  function handlePointerDown(event) {
    if (reduceMotion) {
      toggleTheme();
      return;
    }

    const position = toCanvasPoint(event);
    const nearest = nearestPoint(position);

    if (nearest.index === null || nearest.distance > grabRadius) {
      return;
    }

    event.preventDefault();
    pointer.x = position.x;
    pointer.y = position.y;
    velocity.x = 0;
    velocity.y = 0;
    dragDistance = 0;
    lastMoveTime = window.performance.now();
    grabbedIndex = nearest.index;
    points[grabbedIndex].invMass = 0;
    hitElement.setPointerCapture(event.pointerId);
    hitElement.classList.add('is-pulling');
    hitElement.classList.remove('is-hover');
    start();
  }

  function releasePointer(event, cancelled) {
    if (grabbedIndex === null) {
      return;
    }

    const pull = pullAmount();
    const point = points[grabbedIndex];
    point.invMass = 1;
    point.previousX = point.x - Math.max(-10, Math.min(10, velocity.x * 16));
    point.previousY = point.y - Math.max(-10, Math.min(10, velocity.y * 16));
    grabbedIndex = null;
    idleFrames = 0;
    hitElement.classList.remove('is-pulling');

    if (hitElement.hasPointerCapture(event.pointerId)) {
      hitElement.releasePointerCapture(event.pointerId);
    }

    if (!cancelled && (dragDistance < 8 || (pull > 0.5 && dragDistance > 10))) {
      toggleTheme();
    }

    const rect = hitElement.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;

    if (inside) {
      updateHover(pointer);
    } else {
      hovering = false;
      magnetic = false;
      hitElement.classList.remove('is-hover');
    }

    start();
  }

  hitElement.addEventListener('pointerenter', (event) => {
    const position = toCanvasPoint(event);
    pointer.x = position.x;
    pointer.y = position.y;
    updateHover(position);
  });

  hitElement.addEventListener('pointermove', handlePointerMove);
  hitElement.addEventListener('pointerdown', handlePointerDown);
  hitElement.addEventListener('pointerup', (event) => releasePointer(event, false));
  hitElement.addEventListener('pointercancel', (event) => releasePointer(event, true));
  hitElement.addEventListener('pointerleave', () => {
    if (grabbedIndex === null) {
      hovering = false;
      magnetic = false;
      hitElement.classList.remove('is-hover');
      start();
    }
  });

  window.addEventListener('resize', () => {
    canvasElement.width = width * dpr;
    canvasElement.height = height * dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  });

  hitElement.addEventListener('click', (event) => {
    if (event.detail === 0) {
      toggleTheme();
    }
  });

  hitElement.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleTheme();
    }
  });

  window.addEventListener('openwin:themechange', () => {
    updateLabel();
    points[points.length - 1].previousY += 1.2;
    draw();
    start();
  });

  updateLabel();
  draw();
  start();
}
