package fg

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.SweepGradient
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/**
 * Interactive HSV color wheel supporting hue (angle) and saturation (radius) selection.
 * Brightness (value) is controlled externally via [setBrightness] and reflected by a dim overlay.
 */
class ColorWheelView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    private var hue = 330f          // 0..360
    private var saturation = 0.7f   // 0..1
    private var brightness = 1f     // 0..1

    private var centerX = 0f
    private var centerY = 0f
    private var radius = 0f

    private val huePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val satPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val dimPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2f * resources.displayMetrics.density
        color = Color.argb(60, 255, 255, 255)
    }
    private val thumbFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val thumbOuterStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 3f * resources.displayMetrics.density
        color = Color.WHITE
    }
    private val thumbInnerStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.5f * resources.displayMetrics.density
        color = Color.argb(180, 0, 0, 0)
    }
    private val thumbRadius = 11f * resources.displayMetrics.density

    var onColorChanged: ((Int) -> Unit)? = null

    fun currentColor(): Int = Color.HSVToColor(floatArrayOf(hue, saturation, brightness))

    fun getHue(): Float = hue
    fun getSaturation(): Float = saturation
    fun getBrightness(): Float = brightness

    fun setColor(color: Int) {
        val hsv = FloatArray(3)
        Color.colorToHSV(color, hsv)
        hue = hsv[0]
        saturation = hsv[1]
        brightness = hsv[2]
        invalidate()
    }

    fun setHue(newHue: Float) {
        hue = ((newHue % 360f) + 360f) % 360f
        invalidate()
    }

    fun setSaturation(newSat: Float) {
        saturation = newSat.coerceIn(0f, 1f)
        invalidate()
    }

    fun setBrightness(newVal: Float) {
        brightness = newVal.coerceIn(0f, 1f)
        invalidate()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        val pad = thumbRadius + 4f * resources.displayMetrics.density
        centerX = w / 2f
        centerY = h / 2f
        radius = (min(w, h) / 2f - pad).coerceAtLeast(1f)

        val sweepColors = intArrayOf(
            Color.RED,
            Color.MAGENTA,
            Color.BLUE,
            Color.CYAN,
            Color.GREEN,
            Color.YELLOW,
            Color.RED
        )
        huePaint.shader = SweepGradient(centerX, centerY, sweepColors, null)
        satPaint.shader = RadialGradient(
            centerX, centerY, radius,
            Color.WHITE,
            Color.argb(0, 255, 255, 255),
            Shader.TileMode.CLAMP
        )
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (radius <= 1f) return

        // Base HSV wheel: hue sweep + white saturation radial overlay.
        canvas.drawCircle(centerX, centerY, radius, huePaint)
        canvas.drawCircle(centerX, centerY, radius, satPaint)

        // Reflect current brightness (value) over the wheel.
        val dimAlpha = ((1f - brightness) * 255f).toInt().coerceIn(0, 255)
        if (dimAlpha > 0) {
            dimPaint.color = Color.argb(dimAlpha, 0, 0, 0)
            canvas.drawCircle(centerX, centerY, radius, dimPaint)
        }

        canvas.drawCircle(centerX, centerY, radius, ringPaint)

        // Draw selection thumb.
        val angleRad = Math.toRadians(-hue.toDouble())
        val dist = saturation * radius
        val tx = centerX + (cos(angleRad) * dist).toFloat()
        val ty = centerY + (sin(angleRad) * dist).toFloat()

        thumbFillPaint.color = currentColor()
        canvas.drawCircle(tx, ty, thumbRadius, thumbFillPaint)
        canvas.drawCircle(tx, ty, thumbRadius, thumbOuterStroke)
        canvas.drawCircle(tx, ty, thumbRadius + 1.5f * resources.displayMetrics.density, thumbInnerStroke)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                updateFromTouch(event.x, event.y)
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                parent?.requestDisallowInterceptTouchEvent(false)
                performClick()
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    override fun performClick(): Boolean {
        super.performClick()
        return true
    }

    private fun updateFromTouch(x: Float, y: Float) {
        val dx = x - centerX
        val dy = y - centerY
        val dist = hypot(dx, dy)
        saturation = (dist / radius).coerceIn(0f, 1f)
        // Android SweepGradient goes clockwise starting at 3 o'clock (red -> magenta -> blue -> cyan -> green -> yellow).
        val deg = Math.toDegrees(atan2(-dy.toDouble(), dx.toDouble())).toFloat()
        hue = (deg + 360f) % 360f
        invalidate()
        onColorChanged?.invoke(currentColor())
    }
}
