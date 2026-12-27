<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SubmitLeaderboardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('callsign') && is_string($this->input('callsign'))) {
            $this->merge([
                'callsign' => trim($this->input('callsign')),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'callsign' => ['required', 'string', 'min:2', 'max:20', 'regex:/^[A-Za-z0-9 _-]+$/'],
            'mode' => ['required', 'in:ch1_lv1,ch1_lv2,ch1_lv3,endless,daily'],
            'score' => ['required', 'integer', 'min:0', 'max:250000'],
            'duration_sec' => ['required', 'integer', 'min:5', 'max:3600'],
            'deliveries' => ['required', 'integer', 'min:0', 'max:600'],
            'perfects' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'max_combo' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'krampus_banishes' => ['required', 'integer', 'min:0', 'max:60'],
            'sleigh_id' => ['required', 'in:classic,frostbite,aurora,shadow,parol_star'],
            'client_version' => ['nullable', 'string', 'max:32'],
        ];
    }
}
