package fg

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.SweepGradient
import android.graphics.drawable.Drawable
import android.os.Bundle
import android.util.TypedValue
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import androidx.core.view.isVisible
import androidx.core.widget.doAfterTextChanged
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import com.fuck.iab.billing_hooks_enabled
import com.fuck.iab.frida_gum_enabled
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.color.DynamicColors
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.slider.Slider
import com.google.android.material.textfield.TextInputEditText
import kotlinx.coroutines.launch

// settings screen: the theme palette with dynamic color, and the two module toggles
class SettingsFragment : Fragment() {

    private val viewModel: MainViewModel by activityViewModels()

    private lateinit var amoledSwitch: MaterialSwitch
    private lateinit var dynamicSwitch: MaterialSwitch
    private lateinit var billingSwitch: MaterialSwitch
    private lateinit var gumSwitch: MaterialSwitch

    /** Set while the toggles are bound from the view model state. */
    private var isBinding = false
    private var settingsContent: View? = null
    private val barClearanceListener: (Int) -> Unit = { clearance ->
        val content = settingsContent
        if (content != null && isAdded) {
            val extra = (24 * resources.displayMetrics.density).toInt()
            content.setPadding(
                content.paddingLeft,
                content.paddingTop,
                content.paddingRight,
                clearance + extra
            )
        }
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val v = inflater.inflate(R.layout.page_settings, container, false)
        settingsContent = v.findViewById(R.id.settingsContent)
        (activity as? MainActivity)?.addBottomBarClearanceListener(barClearanceListener)

        val themeRows = v.findViewById<LinearLayout>(R.id.themeRows)
        val current = ThemeGroups.current(requireContext())

        val tv = TypedValue()
        requireContext().theme.resolveAttribute(androidx.appcompat.R.attr.colorPrimary, tv, true)
        val accent = tv.data

        ThemeGroups.all.forEachIndexed { index, group ->
            val item = inflater.inflate(R.layout.item_theme, themeRows, false)

            val label = item.findViewById<TextView>(R.id.themeLabel)
            label.text = group.name
            val swatchView = item.findViewById<ImageView>(R.id.themeSwatch)
            if (index == ThemeGroups.CUSTOM_INDEX) {
                swatchView.clearColorFilter()
                swatchView.setImageDrawable(
                    ColorWheelSwatchDrawable(
                        ThemeGroups.customColor(requireContext()),
                        resources.displayMetrics.density
                    )
                )
            } else {
                swatchView.setColorFilter(group.swatch)
            }

            val selected = index == current
            item.findViewById<View>(R.id.themeRing).isVisible = selected
            if (selected) label.setTextColor(accent)

            item.setOnClickListener {
                if (index == ThemeGroups.CUSTOM_INDEX) {
                    showColorWheelDialog()
                } else {
                    selectTheme(index)
                }
            }
            themeRows.addView(item)
        }

        // The wallpaper palette needs Android 12 and up, and on Android 12 only the
        // manufacturers Material lists; the option is hidden where it can never work.
        val dynamicAvailable = DynamicColors.isDynamicColorAvailable()
        v.findViewById<View>(R.id.dynamicRow).isVisible = dynamicAvailable

        // while the wallpaper colors drive the theme, the palette is only a fallback
        themeRows.alpha =
            if (dynamicAvailable && ThemeGroups.dynamicEnabled(requireContext())) 0.4f else 1f

        amoledSwitch = v.findViewById(R.id.amoledSwitch)
        dynamicSwitch = v.findViewById(R.id.dynamicSwitch)
        billingSwitch = v.findViewById(R.id.billingSwitch)
        gumSwitch = v.findViewById(R.id.gumSwitch)

        v.findViewById<View>(R.id.amoledRow).setOnClickListener { amoledSwitch.toggle() }
        v.findViewById<View>(R.id.dynamicRow).setOnClickListener { dynamicSwitch.toggle() }
        v.findViewById<View>(R.id.billingRow).setOnClickListener { billingSwitch.toggle() }
        v.findViewById<View>(R.id.gumRow).setOnClickListener { gumSwitch.toggle() }

        amoledSwitch.isChecked = ThemeGroups.amoledEnabled(requireContext())
        amoledSwitch.setOnCheckedChangeListener { _, checked ->
            ThemeGroups.setAmoled(requireContext(), checked)
            requireActivity().recreate()
        }

        dynamicSwitch.isChecked = ThemeGroups.dynamicEnabled(requireContext())
        dynamicSwitch.setOnCheckedChangeListener { _, checked ->
            ThemeGroups.setDynamic(requireContext(), checked)
            requireActivity().recreate()
        }

        billingSwitch.setOnCheckedChangeListener { _, checked ->
            if (isBinding) return@setOnCheckedChangeListener
            viewModel.setToggle(billing_hooks_enabled(), checked)
        }
        gumSwitch.setOnCheckedChangeListener { _, checked ->
            if (isBinding) return@setOnCheckedChangeListener
            viewModel.setToggle(frida_gum_enabled(), checked)
        }

        bindBottomBarSettings(v)

        bindToggles()

        // the service can bind after the page opened, so the toggles re-read once it does
        viewLifecycleOwner.lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.state.collect { state ->
                    if (state.connectionStatus == 1) bindToggles()
                }
            }
        }

        return v
    }

    override fun onDestroyView() {
        (activity as? MainActivity)?.removeBottomBarClearanceListener(barClearanceListener)
        settingsContent = null
        super.onDestroyView()
    }

    private fun bindBottomBarSettings(v: View) {
        val ctx = requireContext()
        val floatingRow = v.findViewById<View>(R.id.barFloatingRow)
        val floatingSwitch = v.findViewById<MaterialSwitch>(R.id.barFloatingSwitch)
        val optionsContainer = v.findViewById<View>(R.id.barOptionsContainer)

        val widthSlider = v.findViewById<Slider>(R.id.barWidthSlider)
        val widthValue = v.findViewById<TextView>(R.id.barWidthValue)
        val heightSlider = v.findViewById<Slider>(R.id.barHeightSlider)
        val heightValue = v.findViewById<TextView>(R.id.barHeightValue)
        val bottomOffsetSlider = v.findViewById<Slider>(R.id.barBottomOffsetSlider)
        val bottomOffsetValue = v.findViewById<TextView>(R.id.barBottomOffsetValue)
        val cornerRadiusSlider = v.findViewById<Slider>(R.id.barCornerRadiusSlider)
        val cornerRadiusValue = v.findViewById<TextView>(R.id.barCornerRadiusValue)
        val strokeWidthSlider = v.findViewById<Slider>(R.id.barStrokeWidthSlider)
        val strokeWidthValue = v.findViewById<TextView>(R.id.barStrokeWidthValue)
        val opacitySlider = v.findViewById<Slider>(R.id.barOpacitySlider)
        val opacityValue = v.findViewById<TextView>(R.id.barOpacityValue)
        val spacingSlider = v.findViewById<Slider>(R.id.barSpacingSlider)
        val spacingValue = v.findViewById<TextView>(R.id.barSpacingValue)
        val offsetXSlider = v.findViewById<Slider>(R.id.barOffsetXSlider)
        val offsetXValue = v.findViewById<TextView>(R.id.barOffsetXValue)
        val offsetYSlider = v.findViewById<Slider>(R.id.barOffsetYSlider)
        val offsetYValue = v.findViewById<TextView>(R.id.barOffsetYValue)
        val resetButton = v.findViewById<MaterialButton>(R.id.barResetButton)

        fun applyFromPrefs() {
            val cfg = BottomBarPrefs.load(ctx)
            floatingSwitch.isChecked = cfg.floating
            optionsContainer.isVisible = cfg.floating

            widthSlider.value = cfg.widthPercent.toFloat()
            widthValue.text = "${cfg.widthPercent}%"

            heightSlider.value = cfg.heightDp.toFloat()
            heightValue.text = "${cfg.heightDp}dp"

            bottomOffsetSlider.value = cfg.bottomOffsetDp.toFloat()
            bottomOffsetValue.text = "${cfg.bottomOffsetDp}dp"

            cornerRadiusSlider.value = cfg.cornerRadiusDp.toFloat()
            cornerRadiusValue.text = "${cfg.cornerRadiusDp}dp"

            strokeWidthSlider.value = cfg.strokeWidthDp.toFloat()
            strokeWidthValue.text = "${cfg.strokeWidthDp}dp"

            opacitySlider.value = cfg.opacityPercent.toFloat()
            opacityValue.text = "${cfg.opacityPercent}%"

            spacingSlider.value = cfg.itemSpacingDp.toFloat()
            spacingValue.text = "${cfg.itemSpacingDp}dp"

            offsetXSlider.value = cfg.iconOffsetXDp.toFloat()
            offsetXValue.text = "${cfg.iconOffsetXDp}dp"

            offsetYSlider.value = cfg.iconOffsetYDp.toFloat()
            offsetYValue.text = "${cfg.iconOffsetYDp}dp"
        }

        applyFromPrefs()

        floatingRow.setOnClickListener { floatingSwitch.toggle() }
        floatingSwitch.setOnCheckedChangeListener { _, checked ->
            BottomBarPrefs.setFloating(ctx, checked)
            optionsContainer.isVisible = checked
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        widthSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            widthValue.text = "${vInt}%"
            BottomBarPrefs.setWidthPercent(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        heightSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            heightValue.text = "${vInt}dp"
            BottomBarPrefs.setHeightDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        bottomOffsetSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            bottomOffsetValue.text = "${vInt}dp"
            BottomBarPrefs.setBottomOffsetDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        cornerRadiusSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            cornerRadiusValue.text = "${vInt}dp"
            BottomBarPrefs.setCornerRadiusDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        strokeWidthSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            strokeWidthValue.text = "${vInt}dp"
            BottomBarPrefs.setStrokeWidthDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        opacitySlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            opacityValue.text = "${vInt}%"
            BottomBarPrefs.setOpacityPercent(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        spacingSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            spacingValue.text = "${vInt}dp"
            BottomBarPrefs.setItemSpacingDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        offsetXSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            offsetXValue.text = "${vInt}dp"
            BottomBarPrefs.setIconOffsetXDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        offsetYSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            offsetYValue.text = "${vInt}dp"
            BottomBarPrefs.setIconOffsetYDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        resetButton.setOnClickListener {
            BottomBarPrefs.reset(ctx)
            applyFromPrefs()
            (activity as? MainActivity)?.applyBottomBarStyle()
        }
    }

    private fun bindToggles() {
        isBinding = true
        try {
            billingSwitch.isChecked = viewModel.toggleEnabled(billing_hooks_enabled())
            gumSwitch.isChecked = viewModel.toggleEnabled(frida_gum_enabled())
        } finally {
            isBinding = false
        }
    }

    private fun selectTheme(index: Int) {
        if (ThemeGroups.current(requireContext()) == index) return

        ThemeGroups.select(requireContext(), index)
        ThemeGroups.apply(requireActivity())
        requireActivity().recreate()
    }

    private fun showColorWheelDialog() {
        val ctx = requireContext()
        val view = layoutInflater.inflate(R.layout.dialog_color_wheel, null)
        val wheel = view.findViewById<ColorWheelView>(R.id.colorWheelView)
        val previewCard = view.findViewById<MaterialCardView>(R.id.colorPreviewCard)
        val previewText = view.findViewById<TextView>(R.id.colorPreviewText)
        val hexInput = view.findViewById<TextInputEditText>(R.id.colorHexInput)
        val hueSlider = view.findViewById<Slider>(R.id.colorHueSlider)
        val hueValue = view.findViewById<TextView>(R.id.colorHueValue)
        val satSlider = view.findViewById<Slider>(R.id.colorSatSlider)
        val satValue = view.findViewById<TextView>(R.id.colorSatValue)
        val valSlider = view.findViewById<Slider>(R.id.colorValSlider)
        val valValue = view.findViewById<TextView>(R.id.colorValValue)

        var selectedColor = ThemeGroups.customColor(ctx)
        var updating = false

        fun updatePreviewAndControls(color: Int, fromHex: Boolean = false, fromWheel: Boolean = false, fromSliders: Boolean = false) {
            selectedColor = color
            updating = true
            try {
                previewCard.setCardBackgroundColor(color)
                val isLight = ColorUtils.calculateLuminance(color) > 0.45
                previewText.setTextColor(if (isLight) Color.BLACK else Color.WHITE)

                if (!fromWheel) {
                    wheel.setColor(color)
                }
                if (!fromSliders) {
                    val h = wheel.getHue().toInt().coerceIn(0, 360)
                    val s = (wheel.getSaturation() * 100f).toInt().coerceIn(0, 100)
                    val v = (wheel.getBrightness() * 100f).toInt().coerceIn(0, 100)
                    hueSlider.value = h.toFloat()
                    hueValue.text = "${h}°"
                    satSlider.value = s.toFloat()
                    satValue.text = "${s}%"
                    valSlider.value = v.toFloat()
                    valValue.text = "${v}%"
                }
                if (!fromHex) {
                    val hex = String.format("#%06X", 0xFFFFFF and color)
                    if (hexInput.text?.toString() != hex) {
                        hexInput.setText(hex)
                        hexInput.setSelection(hex.length)
                    }
                }
            } finally {
                updating = false
            }
        }

        wheel.setColor(selectedColor)
        updatePreviewAndControls(selectedColor)

        wheel.onColorChanged = { color ->
            if (!updating) updatePreviewAndControls(color, fromWheel = true)
        }

        hueSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser || updating) return@addOnChangeListener
            hueValue.text = "${value.toInt()}°"
            wheel.setHue(value)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        satSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser || updating) return@addOnChangeListener
            satValue.text = "${value.toInt()}%"
            wheel.setSaturation(value / 100f)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        valSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser || updating) return@addOnChangeListener
            valValue.text = "${value.toInt()}%"
            wheel.setBrightness(value / 100f)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        hexInput.doAfterTextChanged { editable ->
            if (updating) return@doAfterTextChanged
            val raw = editable?.toString()?.trim()?.removePrefix("#").orEmpty()
            if (raw.length == 6) {
                try {
                    val parsed = Color.parseColor("#$raw")
                    updatePreviewAndControls(parsed, fromHex = true)
                } catch (_: IllegalArgumentException) {
                }
            }
        }

        MaterialAlertDialogBuilder(ctx)
            .setTitle("Custom color")
            .setView(view)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Apply") { _, _ ->
                ThemeGroups.setCustomColor(ctx, selectedColor)
                ThemeGroups.apply(requireActivity())
                requireActivity().recreate()
            }
            .show()
    }

    /** Circular rainbow border surrounding the active custom color swatch. */
    private class ColorWheelSwatchDrawable(
        private val centerColor: Int,
        density: Float
    ) : Drawable() {
        private val ringWidth = 4.5f * density
        private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = centerColor
        }

        override fun draw(canvas: Canvas) {
            val b = bounds
            val cx = b.exactCenterX()
            val cy = b.exactCenterY()
            val r = (minOf(b.width(), b.height()) / 2f).coerceAtLeast(1f)
            ringPaint.shader = SweepGradient(
                cx, cy,
                intArrayOf(
                    Color.RED, Color.MAGENTA, Color.BLUE,
                    Color.CYAN, Color.GREEN, Color.YELLOW, Color.RED
                ),
                null
            )
            canvas.drawCircle(cx, cy, r, ringPaint)
            canvas.drawCircle(cx, cy, (r - ringWidth).coerceAtLeast(1f), fillPaint)
        }

        override fun setAlpha(alpha: Int) {
            ringPaint.alpha = alpha
            fillPaint.alpha = alpha
        }

        override fun setColorFilter(colorFilter: ColorFilter?) {
            ringPaint.colorFilter = colorFilter
            fillPaint.colorFilter = colorFilter
        }

        @Deprecated("Deprecated in Java")
        override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }
}
