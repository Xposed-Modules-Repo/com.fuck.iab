package fg

import android.graphics.Color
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
import com.fuck.iab.Apply
import com.fuck.iab.Cancel
import com.fuck.iab.CustomColor
import com.fuck.iab.degreeSymbol
import com.fuck.iab.hashSymbol
import com.fuck.iab.hexColorFormat
import com.fuck.iab.percentSymbol
import com.google.android.material.card.MaterialCardView
import com.google.android.material.color.ColorResourcesOverride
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

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        val v = inflater.inflate(R.layout.page_settings, container, false)

        // The settings content ends a breath above the floating pill, measured at runtime so it
        // tracks the bar wherever it sits; the gap keeps the last card from looking glued to it.
        val content = v.findViewById<View>(R.id.settingsContent)
        content.applyBottomNavClearance(v) { clearance ->
            val padding = clearance +
                    content.resources.getDimensionPixelSize(R.dimen.content_bottom_gap)
            if (content.paddingBottom != padding) {
                content.setPadding(
                    content.paddingLeft,
                    content.paddingTop,
                    content.paddingRight,
                    padding
                )
            }
        }

        val themeRows = v.findViewById<LinearLayout>(R.id.themeRows)
        val current = ThemeGroups.current(requireContext())

        val tv = TypedValue()
        requireContext().theme.resolveAttribute(androidx.appcompat.R.attr.colorPrimary, tv, true)
        val accent = tv.data

        requireContext().theme.resolveAttribute(
            com.google.android.material.R.attr.colorOnSurfaceVariant,
            tv,
            true
        )
        val pickerIconColor = tv.data

        ThemeGroups.all.forEachIndexed { index, group ->
            // Show Custom only when Material can actually override its color resources.
            if (index == ThemeGroups.CUSTOM_INDEX && ColorResourcesOverride.getInstance() == null) {
                return@forEachIndexed
            }
            val item = inflater.inflate(R.layout.item_theme, themeRows, false)

            val label = item.findViewById<TextView>(R.id.themeLabel)
            label.text = group.name
            val swatchView = item.findViewById<ImageView>(R.id.themeSwatch)
            val selected = index == current
            if (index == ThemeGroups.CUSTOM_INDEX) {
                if (selected) {
                    swatchView.background = null
                    swatchView.setPadding(0, 0, 0, 0)
                    swatchView.scaleType = ImageView.ScaleType.FIT_CENTER
                    swatchView.setImageResource(R.drawable.theme_swatch)
                    swatchView.setColorFilter(ThemeGroups.customColor(requireContext()))
                } else {
                    swatchView.setBackgroundResource(R.drawable.theme_picker_bg)
                    // The stroke paints inside the bounds, so a 32dp circle would show a
                    // smaller inner disc than the presets. Grow the outer circle by twice
                    // the stroke width (2 x 1.5dp) so the inner disc matches them.
                    val size = (35 * resources.displayMetrics.density).toInt()
                    (swatchView.layoutParams as ViewGroup.LayoutParams).apply {
                        width = size
                        height = size
                    }
                    // Keep the eyedropper the same drawn size as before the circle grew:
                    // the view is now 35dp, so compensate the padding to keep the icon at
                    // ~18dp instead of letting it scale up with the bigger circle.
                    val pad = ((35 - 18) / 2f * resources.displayMetrics.density).toInt()
                    swatchView.setPadding(pad, pad, pad, pad)
                    swatchView.scaleType = ImageView.ScaleType.FIT_CENTER
                    swatchView.setImageResource(R.drawable.ic_color_picker)
                    swatchView.setColorFilter(pickerIconColor)
                }
            } else {
                swatchView.setColorFilter(group.swatch)
            }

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

        fun updatePreviewAndControls(
            color: Int,
            fromHex: Boolean = false,
            fromWheel: Boolean = false,
            fromSliders: Boolean = false
        ) {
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
                    hueValue.text = "${h}${degreeSymbol()}"
                    satSlider.value = s.toFloat()
                    satValue.text = "${s}${percentSymbol()}"
                    valSlider.value = v.toFloat()
                    valValue.text = "${v}${percentSymbol()}"
                }
                if (!fromHex) {
                    val hex = String.format(hexColorFormat(), 0xFFFFFF and color)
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
            hueValue.text = "${value.toInt()}${degreeSymbol()}"
            wheel.setHue(value)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        satSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser || updating) return@addOnChangeListener
            satValue.text = "${value.toInt()}${percentSymbol()}"
            wheel.setSaturation(value / 100f)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        valSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser || updating) return@addOnChangeListener
            valValue.text = "${value.toInt()}${percentSymbol()}"
            wheel.setBrightness(value / 100f)
            updatePreviewAndControls(wheel.currentColor(), fromWheel = true, fromSliders = true)
        }

        hexInput.doAfterTextChanged { editable ->
            if (updating) return@doAfterTextChanged
            val raw = editable?.toString()?.trim()?.removePrefix(hashSymbol()).orEmpty()
            if (raw.length == 6) {
                try {
                    val parsed = Color.parseColor("${hashSymbol()}$raw")
                    updatePreviewAndControls(parsed, fromHex = true)
                } catch (_: IllegalArgumentException) {
                }
            }
        }

        MaterialAlertDialogBuilder(ctx)
            .setTitle(CustomColor())
            .setView(view)
            .setNegativeButton(Cancel(), null)
            .setPositiveButton(Apply()) { _, _ ->
                ThemeGroups.setCustomColor(ctx, selectedColor)
                ThemeGroups.apply(requireActivity())
                requireActivity().recreate()
            }
            .show()
    }
}
