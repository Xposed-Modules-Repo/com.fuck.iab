package fg

import android.os.Bundle
import android.util.TypedValue
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.view.isVisible
import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.fuck.iab.R
import com.fuck.iab.billing_hooks_enabled
import com.fuck.iab.frida_gum_enabled
import com.fuck.iab.dpUnit
import com.fuck.iab.percentSymbol
import com.google.android.material.button.MaterialButton
import com.google.android.material.color.DynamicColors
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.slider.Slider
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
            val extra = (16 * resources.displayMetrics.density).toInt()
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
            item.findViewById<ImageView>(R.id.themeSwatch).setColorFilter(group.swatch)

            val selected = index == current
            item.findViewById<View>(R.id.themeRing).isVisible = selected
            if (selected) label.setTextColor(accent)

            item.setOnClickListener { selectTheme(index) }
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
        val expandIcon = v.findViewById<ImageView>(R.id.barExpandIcon)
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

        var optionsExpanded = false

        fun updateExpandState(floating: Boolean, animate: Boolean) {
            if (!floating) optionsExpanded = false
            val showOptions = floating && optionsExpanded
            optionsContainer.isVisible = showOptions
            expandIcon.isVisible = floating
            floatingRow.isClickable = floating
            floatingRow.isFocusable = floating
            val targetRotation = if (showOptions) 180f else 0f
            expandIcon.animate().cancel()
            if (animate && floating) {
                expandIcon.animate().rotation(targetRotation).setDuration(180L).start()
            } else {
                expandIcon.rotation = targetRotation
            }
        }

        fun applyFromPrefs() {
            val cfg = BottomBarPrefs.load(ctx)
            floatingSwitch.isChecked = cfg.floating
            updateExpandState(cfg.floating, animate = false)

            widthSlider.value = cfg.widthPercent.toFloat()
            widthValue.text = "${cfg.widthPercent}${percentSymbol()}"

            heightSlider.value = cfg.heightDp.toFloat()
            heightValue.text = "${cfg.heightDp}${dpUnit()}"

            bottomOffsetSlider.value = cfg.bottomOffsetDp.toFloat()
            bottomOffsetValue.text = "${cfg.bottomOffsetDp}${dpUnit()}"

            cornerRadiusSlider.value = cfg.cornerRadiusDp.toFloat()
            cornerRadiusValue.text = "${cfg.cornerRadiusDp}${dpUnit()}"

            strokeWidthSlider.value = cfg.strokeWidthDp.toFloat()
            strokeWidthValue.text = "${cfg.strokeWidthDp}${dpUnit()}"

            opacitySlider.value = cfg.opacityPercent.toFloat()
            opacityValue.text = "${cfg.opacityPercent}${percentSymbol()}"

            spacingSlider.value = cfg.itemSpacingDp.toFloat()
            spacingValue.text = "${cfg.itemSpacingDp}${dpUnit()}"

            offsetXSlider.value = cfg.iconOffsetXDp.toFloat()
            offsetXValue.text = "${cfg.iconOffsetXDp}${dpUnit()}"

            offsetYSlider.value = cfg.iconOffsetYDp.toFloat()
            offsetYValue.text = "${cfg.iconOffsetYDp}${dpUnit()}"
        }

        floatingRow.setOnClickListener {
            if (!floatingSwitch.isChecked) return@setOnClickListener
            optionsExpanded = !optionsExpanded
            updateExpandState(floating = true, animate = true)
        }

        applyFromPrefs()

        floatingSwitch.setOnCheckedChangeListener { _, checked ->
            BottomBarPrefs.setFloating(ctx, checked)
            if (!checked) optionsExpanded = false
            updateExpandState(checked, animate = false)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        widthSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            widthValue.text = "${vInt}${percentSymbol()}"
            BottomBarPrefs.setWidthPercent(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        heightSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            heightValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setHeightDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        bottomOffsetSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            bottomOffsetValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setBottomOffsetDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        cornerRadiusSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            cornerRadiusValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setCornerRadiusDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        strokeWidthSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            strokeWidthValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setStrokeWidthDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        opacitySlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            opacityValue.text = "${vInt}${percentSymbol()}"
            BottomBarPrefs.setOpacityPercent(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        spacingSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            spacingValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setItemSpacingDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        offsetXSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            offsetXValue.text = "${vInt}${dpUnit()}"
            BottomBarPrefs.setIconOffsetXDp(ctx, vInt)
            (activity as? MainActivity)?.applyBottomBarStyle()
        }

        offsetYSlider.addOnChangeListener { _, value, fromUser ->
            if (!fromUser) return@addOnChangeListener
            val vInt = value.toInt()
            offsetYValue.text = "${vInt}${dpUnit()}"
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
}
