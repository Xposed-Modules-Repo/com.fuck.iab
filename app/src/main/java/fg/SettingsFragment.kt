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
import com.google.android.material.color.DynamicColors
import com.google.android.material.materialswitch.MaterialSwitch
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
}
